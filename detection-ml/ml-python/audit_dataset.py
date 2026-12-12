import csv
import json
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

folder = Path.home() / "Datasets" / "phishing-ai-guard"
dataset = folder / "phiusiil.csv"

labels = Counter()
schemes = {"0": Counter(), "1": Counter()}
seen_urls = {}
hosts = set()
duplicates = 0
empty_urls = 0
unreadable_urls = 0
rows = 0

with dataset.open(encoding="utf-8-sig", newline="") as file:
    reader = csv.DictReader(file)

    for row in reader:
        rows += 1
        label = row["label"].strip()

        if label not in {"0", "1"}:
            raise SystemExit("Nieoczekiwana etykieta")

        labels[label] += 1
        address = row["URL"].strip()

        if not address:
            empty_urls += 1
            continue

        # Porównujemy pełny tekst URL po usunięciu
        # skrajnych spacji — bez usuwania query i fragmentu.
        bit = 1 if label == "0" else 2

        if address in seen_urls:
            duplicates += 1

        seen_urls[address] = seen_urls.get(address, 0) | bit

        try:
            parts = urlsplit(address)
            host = parts.hostname
            _ = parts.port

            if parts.scheme not in {"http", "https"} or not host:
                raise ValueError("Nieobsługiwany adres")

            hosts.add(host.lower().rstrip("."))
            schemes[label][parts.scheme] += 1

        except ValueError:
            unreadable_urls += 1

report = {
    "rows": rows,
    "labels": {
        "phishing_0": labels["0"],
        "legitimate_1": labels["1"]
    },
    "empty_urls": empty_urls,
    "duplicate_rows_by_trimmed_url": duplicates,
    "urls_with_conflicting_labels": sum(
        mask == 3 for mask in seen_urls.values()
    ),
    "unique_nonempty_trimmed_urls": len(seen_urls),
    "unique_parsed_hostnames": len(hosts),
    "unreadable_or_unsupported_urls": unreadable_urls,
    "schemes_by_label": {
        "phishing_0": dict(schemes["0"]),
        "legitimate_1": dict(schemes["1"])
    }
}

output = folder / "audit-summary.json"
output.write_text(
    json.dumps(report, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print(json.dumps(report, indent=2, ensure_ascii=False))
print("Raport zapisany:", output)
