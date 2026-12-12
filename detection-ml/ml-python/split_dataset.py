import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

folder = Path.home() / "Datasets" / "phishing-ai-guard"
source = folder / "phiusiil-clean.csv"
destination = folder / "splits-v1"
split_seed = "phishing-url-split-v1"

parts = {name: [] for name in ("train", "validation", "test")}
groups = {name: set() for name in parts}
seen_ids = set()

with source.open(encoding="utf-8", newline="") as file:
    reader = csv.DictReader(file)
    fields = reader.fieldnames

    if not fields or not {
        "record_id", "domain_group", "label"
    }.issubset(fields):
        raise SystemExit("Brakuje wymaganych kolumn")

    for row in reader:
        record_id = row["record_id"]
        group = row["domain_group"]

        if not record_id or record_id in seen_ids:
            raise SystemExit("Pusty lub powtorzony record_id")
        if not group or row["label"] not in {"0", "1"}:
            raise SystemExit("Niepoprawna grupa lub etykieta")

        seen_ids.add(record_id)

        digest = hashlib.sha256(
            (split_seed + "|" + group).encode("utf-8")
        ).digest()
        bucket = int.from_bytes(digest[:8], "big") % 10000

        if bucket < 7000:
            name = "train"
        elif bucket < 8500:
            name = "validation"
        else:
            name = "test"

        parts[name].append(row)
        groups[name].add(group)

overlaps = {
    "train_validation": len(groups["train"] & groups["validation"]),
    "train_test": len(groups["train"] & groups["test"]),
    "validation_test": len(groups["validation"] & groups["test"])
}

if any(overlaps.values()):
    raise SystemExit("Domena wystepuje w kilku czesciach")

for name, rows in parts.items():
    if {row["label"] for row in rows} != {"0", "1"}:
        raise SystemExit("Brakuje jednej z klas w " + name)

def file_hash(path):
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

report = {
    "split_seed": split_seed,
    "method": "SHA256 of domain group with fixed bucket thresholds",
    "label_mapping": "1 phishing / 0 legitimate",
    "clean_dataset_sha256": file_hash(source),
    "domain_overlaps": overlaps,
    "parts": {}
}

destination.mkdir(parents=True, exist_ok=True)

for name, rows in parts.items():
    output = destination / (name + ".csv")

    with output.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)

    counts = Counter(row["label"] for row in rows)
    report["parts"][name] = {
        "rows": len(rows),
        "domain_groups": len(groups[name]),
        "phishing": counts["1"],
        "legitimate": counts["0"],
        "sha256": file_hash(output)
    }

manifest = destination / "split-manifest.json"
manifest.write_text(
    json.dumps(report, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print(json.dumps(report, indent=2, ensure_ascii=False))
print("Zapisano podzial:", destination)
