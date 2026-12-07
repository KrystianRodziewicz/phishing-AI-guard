import csv
import hashlib
import ipaddress
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

import tldextract

folder = Path.home() / "Datasets" / "phishing-ai-guard"
source = folder / "phiusiil.csv"
output = folder / "phiusiil-clean.csv"

extract = tldextract.TLDExtract(
    suffix_list_urls=(),
    cache_dir=None,
    include_psl_private_domains=True
)

seen = {}
records = []
stats = Counter()
excluded = Counter()
group_labels = {}

with source.open(encoding="utf-8-sig", newline="") as file:
    for row in csv.DictReader(file):
        stats["source_rows"] += 1
        address = row["URL"].strip()
        source_label = row["label"].strip()

        if source_label not in {"0", "1"}:
            raise SystemExit("Nieoczekiwana etykieta")

        if address in seen:
            if seen[address] != source_label:
                raise SystemExit("Sprzeczne etykiety tego samego URL")
            stats["duplicates_removed"] += 1
            continue

        seen[address] = source_label

        try:
            if not address or any(c.isspace() for c in address):
                raise ValueError("Pusty adres lub biale znaki")

            parts = urlsplit(address)
            _ = parts.port

            if parts.scheme not in {"http", "https"} or not parts.hostname:
                raise ValueError("Niepoprawny adres")

            host = parts.hostname.lower().rstrip(".")

            try:
                ip = ipaddress.ip_address(host)
                host = ip.compressed
                group = "ip:" + host
            except ValueError:
                host = host.encode("idna").decode("ascii")

                if len(host) > 253 or not all(
                    re.fullmatch(
                        r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?",
                        label
                    )
                    for label in host.split(".")
                ):
                    raise ValueError("Niepoprawny host")

                domain = extract(host)

                if not domain.domain or not domain.suffix:
                    excluded["unknown_suffix_label_" + source_label] += 1
                    continue

                group = domain.domain + "." + domain.suffix

        except (ValueError, UnicodeError):
            excluded["invalid_url_label_" + source_label] += 1
            continue

        # W naszym eksperymencie 1 oznacza phishing.
        label = 1 - int(source_label)

        records.append({
            "record_id": hashlib.sha256(
                address.encode("utf-8")
            ).hexdigest(),
            "url": address,
            "source_label": source_label,
            "label": label,
            "hostname": host,
            "domain_group": group,
            "scheme": parts.scheme
        })

        group_labels[group] = (
            group_labels.get(group, 0) | (1 << label)
        )

fields = [
    "record_id", "url", "source_label", "label",
    "hostname", "domain_group", "scheme"
]

with output.open("w", encoding="utf-8", newline="") as file:
    writer = csv.DictWriter(file, fieldnames=fields)
    writer.writeheader()
    writer.writerows(records)

counts = Counter(record["label"] for record in records)

report = {
    "source_rows": stats["source_rows"],
    "duplicates_removed": stats["duplicates_removed"],
    "excluded": dict(excluded),
    "clean_rows": len(records),
    "phishing_label_1": counts[1],
    "legitimate_label_0": counts[0],
    "domain_groups": len(group_labels),
    "groups_containing_both_labels": sum(
        mask == 3 for mask in group_labels.values()
    ),
    "grouping": "PSL snapshot bundled with tldextract 5.1.3 including private suffixes",
    "label_mapping": "experiment label = 1 - UCI source label"
}

report_file = folder / "prepare-summary.json"
report_file.write_text(
    json.dumps(report, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8"
)

print(json.dumps(report, indent=2, ensure_ascii=False))
print("Oczyszczone dane:", output)
print("Raport:", report_file)
