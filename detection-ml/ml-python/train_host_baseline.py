import csv
import hashlib
import ipaddress
import json
import platform
import warnings
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

import joblib
import numpy as np
import sklearn
from sklearn.exceptions import ConvergenceWarning
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

warnings.filterwarnings("error", category=ConvergenceWarning)

folder = Path.home() / "Datasets" / "phishing-ai-guard"
split_folder = folder / "splits-v1"
output_folder = folder / "baseline-host-v1"
manifest = json.loads(
    (split_folder / "split-manifest.json").read_text(
        encoding="utf-8"
    )
)

FEATURE_NAMES = [
    "host_length",
    "path_length",
    "query_length",
    "fragment_length",
    "host_dots",
    "host_hyphens",
    "host_digits",
    "path_digits",
    "path_slashes",
    "query_ampersands",
    "host_unique_characters",
    "ip_host",
    "has_userinfo",
    "is_http",
]


def file_hash(path):
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def features(address):
    parts = urlsplit(address)
    host = (parts.hostname or "").lower().rstrip(".")

    try:
        ipaddress.ip_address(host)
        is_ip = 1
    except ValueError:
        is_ip = 0

    return [
        len(host),
        len(parts.path),
        len(parts.query),
        len(parts.fragment),
        host.count("."),
        host.count("-"),
        sum(character.isdigit() for character in host),
        sum(character.isdigit() for character in parts.path),
        parts.path.count("/"),
        parts.query.count("&"),
        len(set(host)),
        is_ip,
        int(bool(parts.username or parts.password)),
        int(parts.scheme == "http"),
    ]


def load_part(name):
    path = split_folder / (name + ".csv")

    if file_hash(path) != manifest["parts"][name]["sha256"]:
        raise SystemExit("Niezgodny hash pliku " + name)

    with path.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))

    if len(rows) != manifest["parts"][name]["rows"]:
        raise SystemExit("Niezgodna liczba wierszy " + name)

    labels = np.array([int(row["label"]) for row in rows])
    if set(labels.tolist()) != {0, 1}:
        raise SystemExit("Niepoprawne etykiety " + name)

    matrix = np.array(
        [features(row["url"]) for row in rows],
        dtype=np.float64,
    )
    domains = {row["domain_group"] for row in rows}
    return matrix, labels, domains


def metrics(labels, scores):
    predicted = (scores >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(
        labels, predicted, labels=[0, 1]
    ).ravel()

    return {
        "rows": int(len(labels)),
        "phishing": int(labels.sum()),
        "legitimate": int((labels == 0).sum()),
        "threshold": 0.5,
        "precision": float(
            precision_score(labels, predicted, zero_division=0)
        ),
        "recall": float(
            recall_score(labels, predicted, zero_division=0)
        ),
        "f1": float(
            f1_score(labels, predicted, zero_division=0)
        ),
        "false_positive_rate": (
            float(fp / (fp + tn)) if fp + tn else None
        ),
        "roc_auc": (
            float(roc_auc_score(labels, scores))
            if len(np.unique(labels)) == 2 else None
        ),
        "tn": int(tn),
        "fp": int(fp),
        "fn": int(fn),
        "tp": int(tp),
    }


def evaluate(labels, scores, https_mask):
    return {
        "all_validation": metrics(labels, scores),
        "https_validation": metrics(
            labels[https_mask], scores[https_mask]
        ),
    }


print("Wczytuje trening", flush=True)
x_train, y_train, train_domains = load_part("train")

print("Wczytuje walidacje", flush=True)
x_validation, y_validation, validation_domains = load_part(
    "validation"
)

if train_domains & validation_domains:
    raise SystemExit("Domeny przeciekaja miedzy czesciami")

https_mask = x_validation[:, -1] == 0

if not https_mask.any():
    raise SystemExit("Brakuje adresow HTTPS na walidacji")

results = {
    "http_only": evaluate(
        y_validation,
        x_validation[:, -1],
        https_mask,
    )
}
models = {}

selected_names = [
    "host_length",
    "host_dots",
    "host_hyphens",
    "host_digits",
    "host_unique_characters",
    "ip_host",
]
selected_indices = [
    FEATURE_NAMES.index(name) for name in selected_names
]

for name in ["logistic_host_only"]:
    print("Trenuje: " + name, flush=True)

    train_features = x_train[:, selected_indices]
    validation_features = x_validation[:, selected_indices]

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(
            C=1.0,
            solver="lbfgs",
            max_iter=1000,
        ),
    )

    with threadpool_limits(limits=4):
        model.fit(train_features, y_train)
        scores = model.predict_proba(validation_features)[:, 1]

    results[name] = evaluate(
        y_validation, scores, https_mask
    )
    models[name] = {
        "pipeline": model,
        "feature_names": selected_names,
    }

report = {
    "created_at": datetime.now(timezone.utc).isoformat(),
    "python": platform.python_version(),
    "sklearn": sklearn.__version__,
    "numpy": np.__version__,
    "split_manifest_sha256": file_hash(
        split_folder / "split-manifest.json"
    ),
    "label_mapping": "1 phishing / 0 legitimate",
    "evaluation": "validation only",
    "feature_scope": "hostname only",
    "feature_names": selected_names,
    "test_evaluated": False,
    "decision_threshold": 0.5,
    "results": results,
}

output_folder.mkdir(parents=True, exist_ok=True)

report_path = output_folder / "validation-results.json"
report_path.write_text(
    json.dumps(report, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8",
)

joblib.dump(
    {
        "models": models,
        "metadata": {
            key: value for key, value in report.items()
            if key != "results"
        },
    },
    output_folder / "models.joblib",
)

print(json.dumps(report, indent=2, ensure_ascii=False))
print("Raport:", report_path)
print("Modele:", output_folder / "models.joblib")
