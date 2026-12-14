"""Frozen-model diagnostic on documentation URLs; no training or network access."""
import argparse
import csv
import hashlib
import ipaddress
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

FEATURE_NAMES = [
    "host_length", "path_length", "query_length", "fragment_length",
    "host_dots", "host_hyphens", "host_digits", "path_digits", "path_slashes",
    "query_ampersands", "host_unique_characters", "ip_host", "has_userinfo", "is_http",
]


def features(address):
    parts = urlsplit(address)
    host = (parts.hostname or "").lower().rstrip(".")
    try:
        ipaddress.ip_address(host)
        is_ip = 1
    except ValueError:
        is_ip = 0
    return [
        len(host), len(parts.path), len(parts.query), len(parts.fragment),
        host.count("."), host.count("-"), sum(c.isdigit() for c in host),
        sum(c.isdigit() for c in parts.path), parts.path.count("/"),
        parts.query.count("&"), len(set(host)), is_ip,
        int(bool(parts.username or parts.password)), int(parts.scheme == "http"),
    ]


def file_hash(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_controls(path):
    with path.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))
    if not rows or len({r["case_id"] for r in rows}) != len(rows):
        raise ValueError("Missing or duplicate case IDs")
    if len({r["url"] for r in rows}) != len(rows):
        raise ValueError("Duplicate URLs")
    for row in rows:
        p = urlsplit(row["url"])
        group = row["domain_group"]
        if (row["label"] != "0" or p.scheme != "https" or not p.hostname
                or not group or not (p.hostname == group or p.hostname.endswith("." + group))
                or p.path in ("", "/") or p.username or p.password or p.query or p.fragment
                or not row["source"] or not row["verified_on"]):
            raise ValueError("Invalid negative documentation control")
    return rows


def audit_overlap(folder, manifest, controls):
    control_groups = {r["domain_group"] for r in controls}
    control_ids = {hashlib.sha256(r["url"].encode()).hexdigest() for r in controls}
    result = {}
    # Do not open test.csv, including for overlap checks.
    for name in ("train", "validation"):
        path = folder / "splits-v1" / (name + ".csv")
        if file_hash(path) != manifest["parts"][name]["sha256"]:
            raise ValueError("Split hash mismatch: " + name)
        with path.open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
        groups = {r["domain_group"] for r in rows}
        ids = {r["record_id"] for r in rows}
        result[name] = {
            "shared_domain_groups": sorted(groups & control_groups),
            "exact_original_url_matches": len(ids & control_ids),
        }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=Path.home() / "Datasets/phishing-ai-guard")
    args = parser.parse_args()
    folder = args.data_dir.expanduser()
    here = Path(__file__).resolve().parent
    output = folder / "path-controls-v1/results.json"
    if output.exists():
        raise SystemExit("Report already exists; preserve or rename it before rerunning")
    controls_path = here / "legitimate-path-controls.csv"
    controls = load_controls(controls_path)
    manifest_path = folder / "splits-v1/split-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest["label_mapping"] != "1 phishing / 0 legitimate":
        raise ValueError("Unexpected split label mapping")
    overlap = audit_overlap(folder, manifest, controls)

    import joblib
    import numpy as np
    import sklearn
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    urls = [r["url"] for r in controls]
    # Synthetic paired inputs: identical hosts with empty path or just '/'.
    bare = ["https://" + urlsplit(url).netloc for url in urls]
    variants = {"documentation_path": urls, "synthetic_empty_path": bare,
                "synthetic_root_slash": [url + "/" for url in bare]}
    rows = [dict(row, predictions={}) for row in controls]
    summary = {}
    source_files = {}
    for model_folder in ("baseline-v1", "baseline-host-v1"):
        report_path = folder / model_folder / "validation-results.json"
        model_path = folder / model_folder / "models.joblib"
        report = json.loads(report_path.read_text(encoding="utf-8"))
        if report["sklearn"] != sklearn.__version__:
            raise ValueError("Activate the original training environment: scikit-learn " + report["sklearn"])
        if (report["split_manifest_sha256"] != file_hash(manifest_path)
                or report["label_mapping"] != "1 phishing / 0 legitimate"
                or report["decision_threshold"] != 0.5 or report["test_evaluated"] is not False):
            raise ValueError("Incompatible model report")
        # Only load locally trained, trusted model files, never downloaded third-party pickles.
        saved = joblib.load(model_path)
        if saved["metadata"] != {k: v for k, v in report.items() if k != "results"}:
            raise ValueError("Model metadata does not match report")
        source_files[model_folder] = {"model_sha256": file_hash(model_path), "report_sha256": file_hash(report_path)}
        expected_names = ({"logistic_with_protocol", "logistic_without_protocol"}
                          if model_folder == "baseline-v1" else {"logistic_host_only"})
        if set(saved["models"]) != expected_names:
            raise ValueError("Unexpected model variants")
        for name, entry in saved["models"].items():
            names = entry["feature_names"]
            expected_features = (FEATURE_NAMES if name == "logistic_with_protocol" else
                                 FEATURE_NAMES[:-1] if name == "logistic_without_protocol" else
                                 ["host_length", "host_dots", "host_hyphens", "host_digits", "host_unique_characters", "ip_host"])
            pipeline = entry["pipeline"]
            if (names != expected_features or not isinstance(pipeline, Pipeline)
                    or len(pipeline.steps) != 2 or not isinstance(pipeline.steps[0][1], StandardScaler)
                    or not isinstance(pipeline.steps[1][1], LogisticRegression)
                    or list(pipeline.classes_) != [0, 1]):
                raise ValueError("Unexpected model or features")
            indices = [FEATURE_NAMES.index(n) for n in names]
            summary[name] = {}
            for kind, addresses in variants.items():
                matrix = np.array([features(url) for url in addresses], dtype=np.float64)[:, indices]
                scores = pipeline.predict_proba(matrix)[:, 1]
                if not np.isfinite(scores).all():
                    raise ValueError("Nonfinite model scores")
                alarms = (scores >= 0.5).astype(int)
                summary[name][kind] = {"rows": len(controls), "alarms": int(alarms.sum()),
                                       "alarm_fraction": float(alarms.mean())}
                for row, score, alarm in zip(rows, scores, alarms):
                    row["predictions"].setdefault(name, {})[kind] = {
                        "score": float(score), "alarm": int(alarm)}

    completed = subprocess.run(
        ["node", "--experimental-strip-types", str(here / "evaluate_url_rules.mjs")],
        input=json.dumps(urls), text=True, capture_output=True, check=True, timeout=30)
    rules = json.loads(completed.stdout)
    if len(rules) != len(controls) or any(not r["valid"] for r in rules):
        raise ValueError("Rules rejected a control URL")
    for row, rule in zip(rows, rules):
        row["rule_result"] = rule
    summary["rules"] = {"rows": len(rules), "any_warning": sum(r["level"] >= 1 for r in rules),
                        "medium_or_high_warning": sum(r["level"] >= 2 for r in rules)}
    report = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "purpose": "small selected negative-only diagnostic; not independent effectiveness estimate",
        "threshold": 0.5, "test_evaluated": False, "models_retrained": False,
        "controls_sha256": file_hash(controls_path), "script_sha256": file_hash(Path(__file__)),
        "split_manifest_sha256": file_hash(manifest_path), "sklearn": sklearn.__version__,
        "model_sources": source_files, "overlap_with_existing_splits": overlap,
        "summary": summary, "cases": rows,
        "limitations": ["12 handpicked pages on 4 domain groups; no phishing examples",
                        "Shared domains or exact URLs may overlap earlier data; overlap is reported",
                        "Synthetic empty/root paths are paired feature diagnostics, not verified pages",
                        "No recall or population false-positive rate can be inferred",
                        "Model scores are not established calibrated phishing probabilities"],
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("x", encoding="utf-8") as file:
        file.write(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    print("Raport:", output)


if __name__ == "__main__":
    main()
