# URL rules versus ML on validation data

Rule sources were taken from main at commit c733afa8b592dd6e8bada9808c08315166677793.
The comparison tests and full rule comparison were also rerun using PR #13 sources at commit 75cddc0c967968c1e2bc97db2cbf7cc96922db22, producing identical rule metrics.

Full metrics and recorded hashes: validation-comparison.json.

Validation: 36821 URLs, including 16434 phishing and 20387 legitimate examples.
HTTPS subset: 28845 URLs, including 8458 phishing examples.
Invalid rule inputs: 0.
The held-out test split has not been evaluated.

| Variant | Overall recall | False-positive rate | HTTPS recall |
| --- | ---: | ---: | ---: |
| Rules: any warning | 48.546% | 0.000% | 0.024% |
| Rules: at least MEDIUM | 0.006% | 0.000% | 0.012% |
| HTTP only | 48.534% | 0.000% | 0.000% |
| ML: URL features with protocol | 98.588% | 0.044% | 97.257% |
| ML: URL features without explicit protocol | 66.557% | 1.354% | 97.801% |
| ML: hostname only | 41.073% | 6.823% | 53.192% |

## Interpretation

- Any rule warning detected 7978 of 16434 phishing URLs; HTTP alone detected 7976.
- On HTTPS, any rule warning detected only 2 of 8458 phishing URLs.
- The MEDIUM/HIGH criterion detected 1 phishing URL across the full validation split.
- The brand list contains only the fictional DemoBank, limiting coverage of brand impersonation.
- Zero false positives in this split do not establish zero false positives in real-world traffic.
- All legitimate source URLs use HTTPS, and all legitimate training URLs have empty paths.
- High scores from path-based models may reflect dataset collection and formatting.
- Removing the explicit protocol feature does not remove other dataset differences.
- The dataset lacks the inputs needed to evaluate form and hidden-text detectors.
- Both rule thresholds are reported. No production threshold was selected or tuned on the test split.
- Rule metrics were recomputed. ML metrics were read from earlier reports after checking the manifest and cohort counts.

## Implications for the extension

The experimental models are not being integrated into the extension yet.

Both path-based models alarmed on all 12 selected documentation URLs and every paired input with only a trailing slash, but on none of the same hosts with empty paths. They are unsuitable for deployment in this state.

The hostname-only model remains an experimental baseline. Its general usefulness is not established by this small control set.

The URL rules currently detect almost exclusively HTTP cases on this dataset, not phishing in general.

## Historical source hashes and PR #21

validation-comparison.json records source hashes from before PR #21.

PR #21 translated user-facing text and comments in url-analyzer.ts and the adapter without changing rule logic, signal codes or severity mappings. The recorded classification metrics remain applicable to that text-only change.

The historical hashes are preserved as provenance for the source snapshots actually evaluated. They are not hashes of the translated sources or current main.

No model was retrained and no test-split evaluation was performed for this documentation update.

## Verification

- Executed the actual TypeScript rules using Node 24.24.0 without fetching the listed websites.
- Checked SHA256 hashes of validation data and the manifest, labels, unique IDs and matching ML cohorts.
- Three comparison tests cover the confusion matrix, no detections and adapter behavior on synthetic examples.
- The script rejects a hash mismatch and refuses to overwrite an existing report.
- The held-out test split remains reserved for evaluation after the method is frozen.
