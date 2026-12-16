# URL analysis experiment

Source: PhiUSIIL Phishing URL (Website), UCI dataset 967.
Authors: Arvind Prasad and Shalini Chandra.
https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset
Source license: CC BY 4.0.

## Preparation

- Data and model files remain outside the repository in ~/Datasets/phishing-ai-guard.
- Removed 425 duplicate URLs after trimming surrounding whitespace.
- Excluded 766 phishing URLs without a recognized domain suffix.
- Retained 234604 records.
- Experiment labels: 1 = phishing, 0 = legitimate, reversing the UCI source labels.
- URLs are grouped by registrable domain, including private suffixes.
- Domain groups do not overlap between training, validation and test splits.
- Training: 160951 records; validation: 36821; test: 36832.
- Feature extraction does not open websites.

## Validation results at a threshold of 0.5

| Model | Precision | Recall | F1 | False-positive rate |
| --- | ---: | ---: | ---: | ---: |
| Without the explicit protocol feature | 97.54% | 66.56% | 79.12% | 1.35% |
| Six hostname features only | 82.91% | 41.07% | 54.93% | 6.82% |

The model without the explicit protocol feature still uses path features and other URL components.

The hostname-only model uses hostname length, counts of dots, hyphens, digits and distinct characters, and an IP-address indicator.

## Limitations

Every legitimate training URL uses HTTPS and has an empty path.
Only 5.10% of phishing HTTPS training URLs have an empty path.
The models may learn how the dataset was collected or formatted.
Removing the explicit protocol feature does not remove this issue.

All 766 excluded URLs were phishing URLs, limiting dataset coverage.
Results apply to this dataset and do not establish effectiveness on current real-world phishing.

A URL-only TypeScript rule comparison is available in VALIDATION_COMPARISON.md.
It does not evaluate form or hidden-text detectors.
The held-out test split has not been evaluated.

## Implications for the extension

These experimental models are not being integrated into the extension yet.

Both models using path features raised alarms for all 12 documentation URLs in the selected control set and all paired inputs with only a trailing slash. They raised no alarms for the same hosts with empty paths. They are unsuitable for deployment in their current form.

The hostname-only model also remains an experimental baseline.

On HTTPS validation URLs, the current rules detected only 2 of 8458 phishing examples. Almost all detections on the full validation split were explained by HTTP alone.

See PATH_CONTROLS.md and the recorded reports for the scope and limitations of these observations.
