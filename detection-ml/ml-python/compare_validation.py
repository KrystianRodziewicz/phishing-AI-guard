"""Compare URL rules with existing ML reports; never open test.csv or websites."""
import argparse
import csv
import hashlib
import io
import json
import subprocess
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def metrics(labels, predicted):
    tn = fp = fn = tp = 0
    for label, decision in zip(labels, predicted):
        if label == 1:
            tp += decision == 1
            fn += decision == 0
        else:
            fp += decision == 1
            tn += decision == 0
    return {
        "rows": len(labels), "phishing": tp + fn, "legitimate": tn + fp,
        "precision": tp / (tp + fp) if tp + fp else 0.0,
        "recall": tp / (tp + fn) if tp + fn else 0.0,
        "f1": 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else 0.0,
        "false_positive_rate": fp / (fp + tn) if fp + tn else None,
        "tn": tn, "fp": fp, "fn": fn, "tp": tp,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=Path.home() / "Datasets/phishing-ai-guard")
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    folder = args.data_dir.expanduser()
    here = Path(__file__).resolve().parent
    repo = here.parents[1]
    manifest_bytes = (folder / "splits-v1/split-manifest.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    validation_bytes = (folder / "splits-v1/validation.csv").read_bytes()
    info = manifest["parts"]["validation"]
    if sha256(validation_bytes) != info["sha256"]:
        raise SystemExit("Validation hash does not match manifest")
    if manifest["label_mapping"] != "1 phishing / 0 legitimate":
        raise SystemExit("Unexpected label mapping")
    rows = list(csv.DictReader(io.StringIO(validation_bytes.decode("utf-8"))))
    if len(rows) != info["rows"] or not rows:
        raise SystemExit("Unexpected validation row count")
    if {r["label"] for r in rows} != {"0", "1"}:
        raise SystemExit("Unexpected labels")
    if len({r["record_id"] for r in rows}) != len(rows):
        raise SystemExit("Duplicate record IDs")
    labels = [int(r["label"]) for r in rows]
    if sum(labels) != info["phishing"] or len(rows) - sum(labels) != info["legitimate"]:
        raise SystemExit("Class counts do not match manifest")
    if any(urlsplit(r["url"]).scheme not in ("http", "https") for r in rows):
        raise SystemExit("Unexpected URL scheme")
    https_indices = [i for i, r in enumerate(rows) if urlsplit(r["url"]).scheme == "https"]
    if not https_indices:
        raise SystemExit("Missing HTTPS cohort")

    reports = {}
    for name in ("baseline-v1", "baseline-host-v1"):
        raw = (folder / name / "validation-results.json").read_bytes()
        report = json.loads(raw)
        if (report["split_manifest_sha256"] != sha256(manifest_bytes)
                or report["evaluation"] != "validation only"
                or report["test_evaluated"] is not False
                or report["label_mapping"] != "1 phishing / 0 legitimate"
                or report["decision_threshold"] != 0.5):
            raise SystemExit("Incompatible ML report: " + name)
        for variant in report["results"].values():
            for cohort, count, positive in (
                ("all_validation", len(rows), sum(labels)),
                ("https_validation", len(https_indices), sum(labels[i] for i in https_indices)),
            ):
                m = variant[cohort]
                if (m["rows"] != count or m["phishing"] != positive
                        or m["threshold"] != 0.5 or m["tp"] + m["fn"] != positive
                        or m["tn"] + m["fp"] != count - positive):
                    raise SystemExit("ML cohort does not match validation: " + name)
        reports[name] = {"sha256": sha256(raw), "results": report["results"]}

    completed = subprocess.run(
        [args.node, "--experimental-strip-types", str(here / "evaluate_url_rules.mjs")],
        input=json.dumps([r["url"] for r in rows]), text=True,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180, check=False,
    )
    if completed.returncode:
        raise SystemExit("Node rule evaluation failed; no report written")
    outcomes = json.loads(completed.stdout)
    if len(outcomes) != len(rows) or any(
        type(o.get("valid")) is not bool or type(o.get("level")) is not int
        or o["level"] not in (0, 1, 2, 3) or not isinstance(o.get("codes"), list)
        or any(not isinstance(c, str) for c in o["codes"])
        for o in outcomes
    ):
        raise SystemExit("Invalid rule output")
    results = {}
    # Report both definitions explicitly; no threshold is chosen using test data.
    for definition, minimum in (("any_warning", 1), ("medium_or_high_warning", 2)):
        predicted = [int(o["valid"] and o["level"] >= minimum) for o in outcomes]
        results[definition] = {
            "all_validation": metrics(labels, predicted),
            "https_validation": metrics([labels[i] for i in https_indices], [predicted[i] for i in https_indices]),
        }
    sources = [
        "extension/lib/url-analyzer.ts", "docs/analysis-contract.ts",
        "detection-ml/rules-ts/url-warning-adapter.ts",
        "detection-ml/ml-python/evaluate_url_rules.mjs",
        "detection-ml/ml-python/compare_validation.py",
    ]
    report = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "evaluation": "validation only", "test_evaluated": False,
        "label_mapping": "1 phishing / 0 legitimate",
        "split_manifest_sha256": sha256(manifest_bytes),
        "validation_sha256": sha256(validation_bytes),
        "source_sha256": {name: sha256((repo / name).read_bytes()) for name in sources},
        "invalid_rule_inputs": sum(not o["valid"] for o in outcomes),
        "invalid_input_policy": "counted as negative; never silently excluded",
        "warning_counts": dict(Counter(c for o in outcomes for c in o["codes"])),
        "rules": results, "existing_ml_reports": reports,
        "limitations": [
            "URL rules only; forms and hidden text are not present in this dataset",
            "The brand list contains only the fictional DemoBank",
            "Protocol and path formatting differ between dataset classes",
            "ML results are read from prior reports, not recomputed or independently verified here",
            "These results do not establish effectiveness on current real-world phishing",
        ],
    }
    output = folder / "rules-comparison-v1/validation-results.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        raise SystemExit("Report already exists; preserve or rename it before rerunning")
    with output.open("x", encoding="utf-8") as file:
        file.write(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"rules": results, "invalid_rule_inputs": report["invalid_rule_inputs"]}, indent=2))
    print("Report:", output)


if __name__ == "__main__":
    main()
