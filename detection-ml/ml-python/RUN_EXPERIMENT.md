# Running the experiment

Run commands from the repository root.
The original models were trained using Python 3.9.6.
The rule comparison was checked with Python 3.12.16 and Node 24.24.0.

## Data and environment

Dataset: https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset
Source attribution and limitations: experiment-notes.md.

Save the extracted source CSV as ~/Datasets/phishing-ai-guard/phiusiil.csv.
Do not visit websites listed in the dataset.

SHA256 of the UCI archive used for this experiment:
0a639fd03aea6308c5b1c10c92aa23c2ce1505447a9137271865cd0badc9a59a

    python3 -m venv ~/Datasets/phishing-ai-guard/.venv
    source ~/Datasets/phishing-ai-guard/.venv/bin/activate
    python -m pip install -r detection-ml/ml-python/requirements-experiment.txt
    python detection-ml/ml-python/audit_dataset.py
    python detection-ml/ml-python/prepare_dataset.py
    python detection-ml/ml-python/split_dataset.py
    python detection-ml/ml-python/train_baseline.py
    python detection-ml/ml-python/train_host_baseline.py

If prepared data and reports already exist, do not repeat preparation or training.
These scripts overwrite their previous outputs. Preserve a copy before making changes.
Source labels are reversed: the experiment uses 1 = phishing and 0 = legitimate.

## Comparing URL rules with saved ML reports

Node 24 is required.
The comparison itself does not require pip packages or npm installation.
It does not load joblib models, visit websites or read test.csv.
It uses the actual TypeScript adapter from this copy of the repository.

    python3 -m unittest discover -s detection-ml/ml-python -p 'test_compare_validation.py' -v
    python3 detection-ml/ml-python/compare_validation.py

Optional alternative data directory:

    python3 detection-ml/ml-python/compare_validation.py --data-dir /path/to/data

The report is saved to ~/Datasets/phishing-ai-guard/rules-comparison-v1/validation-results.json.
An existing report is not overwritten. Preserve or rename it before rerunning.
The report records SHA256 hashes of rule sources and input files.

Both rule criteria are reported: any warning, and at least MEDIUM.
A default LOW result without warnings does not count as a detection.
Invalid inputs are counted explicitly and treated as negative predictions.
ML metrics come from earlier reports matching the split manifest, not from a new training run.

This comparison covers URL text only, not forms or hidden AI instructions.
Do not change rules or models based on the held-out test split.
Data and model files stay outside the repository.

## Path controls and deployment status

See PATH_CONTROLS.md for a small diagnostic using documentation URLs and paired path variants.

The experimental models are not being integrated into the extension yet.
The path-based models raise alarms even for the paired trailing-slash inputs in this selected control set.

The stored reports remain historical records.
See VALIDATION_COMPARISON.md for the pre-#21 source-hash note.
