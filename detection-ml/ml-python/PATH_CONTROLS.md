# Legitimate URL controls with longer paths

This addition to PR #13 addresses the review comment about empty paths in legitimate URLs.
It does not modify the PhiUSIIL CSV files, data split, fitted models or previous reports.

## Control set

legitimate-path-controls.csv contains 12 handpicked Python, Node.js, MDN and GitHub documentation URLs, checked as existing documentation pages on December 14, 2026.
Each record includes its source and verification date.

Label 0 is a control-set assumption: a legitimate documentation page.
It is not a security certification of the entire domain or a random representative sample.
Only URLs and source information are recorded; documentation content is not copied.

Each URL is compared with:

- its actual documentation path
- the same host with an empty path
- the same host with only a trailing slash

The last two variants are synthetic diagnostic inputs, not separately verified pages.
They isolate the effect of changing the path while keeping the host unchanged.
The model threshold stays at 0.5 and no models are retrained.
The hostname-only model should produce identical scores for all three variants of the same host.

## Running the diagnostic

From the repository root, activate the original training environment:

    source ~/Datasets/phishing-ai-guard/.venv/bin/activate
    python -m unittest discover -s detection-ml/ml-python -p 'test_path_controls.py' -v
    python detection-ml/ml-python/check_path_controls.py

The script loads only trusted joblib models previously trained locally.
Do not use third-party model files.
It requires the same scikit-learn version as training and stops before loading a model if the version does not match.

Output: ~/Datasets/phishing-ai-guard/path-controls-v1/results.json.
Existing reports are not overwritten.
The script makes no network requests.

## Recorded outcome and extension status

The recorded report is path-controls-results.json.
Its source hashes identify the scripts used for that recorded run, before this English-only message update.
The report is preserved as historical evidence rather than relabeled as a new evaluation.

Both path-based models raised alarms on 12/12 documentation URLs and 12/12 synthetic trailing-slash inputs, but on 0/12 paired empty-path inputs.

The hostname-only model and URL rules raised no alarms on the documentation URLs.

These experimental models are not being integrated into the extension yet.
The path-based models are unsuitable for deployment in their current form.
The hostname-only model also remains experimental.

## Interpretation and limitations

The report lists each case and the number and fraction of alarms in this small selected sample.
Do not infer recall, F1 or a population false-positive rate from these 12 negative examples on four domain groups.

The report explicitly checks shared domain groups and exact URL matches against training and validation.
python.org and mozilla.org overlap training domain groups; no exact original URL matches were found.

This is not an independent benchmark.
test.csv is not read.
The results diagnose path sensitivity, not justify tuning models to these 12 pages.
Model scores are not established calibrated phishing probabilities.

Tool tests create small fixture models solely for testing the diagnostic.
They are not results from the experimental models and do not modify those models.
