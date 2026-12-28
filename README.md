# Phishing AI Guard

A student-built Chrome extension that checks addresses and selected page content
for phishing warning signs. Analysis runs locally in the browser.

**No warnings does not mean safe.** This is an educational prototype, not a
complete phishing protection service.

## Screenshots

These are cropped screenshots of actual manual address checks. The websites were
not opened for these checks; page content was not inspected.

### Brand warning

![Manual address check highlighting a PayPal ASCII lookalike with a medium-risk warning](docs/screenshots/01-brand-warning.png)

### Learn mode

![Learn mode explaining a brand typo warning, checking advice and an example](docs/screenshots/02-learn-mode.png)

### Listed official domain

![Allegro Lokalnie address check with no warnings and a reminder that this does not establish safety](docs/screenshots/03-official-domain.png)

## Features

- **Automatic page check:** opening the popup checks the current tab's address,
  password-form structure and selected hidden text.
- **Manual address check:** paste an address without opening the website.
  This checks the address only.
- **Explainable warnings:** LOW, MEDIUM or HIGH risk, short explanations and
  highlighting of suspicious address fragments.
- **Brand hints:** a small curated list for PayPal, Allegro and InPost, plus the
  fictional DemoBank test fixture. It detects ordinary typos, embedded names and
  limited ASCII lookalikes such as `p4yp4l.example`.
- **Local history:** up to 20 sites, retaining the worst recorded result for each
  origin and the latest check time. History distinguishes page and address checks.
- **Learn mode:** explanations of what each warning means, how to check it and
  an example. The on/off preference is saved locally.

The domain list is manually maintained and incomplete. Listed domains and their
dot-separated subdomains skip only their own brand-name warning. Other checks
remain active. See [sources and matching limits](detection-ml/REAL_BRANDS.md).

## Run locally

Requires **Node.js 24** and npm.

```bash
git clone https://github.com/KrystianRodziewicz/phishing-AI-guard.git
cd phishing-AI-guard/extension
npm ci
npm run compile
npm run build
```

In Chrome:

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select `extension/.output/chrome-mv3`
   inside your checkout.
4. Pin the extension and open its popup on an HTTP or HTTPS page.

After rebuilding, reload the extension on `chrome://extensions`. Restricted
browser pages cannot be inspected; manual checks still analyze address text only.

## Example checks

Paste these into the extension's manual address field. Synthetic examples do
not need to be opened in a browser.

| Input | Expected address-only result |
| --- | --- |
| `https://paypal.com` | No warning from the current URL rules; not a safety guarantee |
| `https://allegrolokalnie.pl` | No brand-name warning for this listed domain |
| `https://inpost.co.uk` | No brand-name warning for this listed domain |
| `https://p4yp4l.example` | MEDIUM: ASCII lookalike of PayPal |
| `https://securepaypal.example` | MEDIUM: brand name outside its listed domains |
| `https://allegro.eu.evil.test` | MEDIUM: appended foreign domain |
| `http://example.com` | LOW: plain HTTP |

To exercise form and hidden-text checks, serve the included test pages from
the repository root:

```bash
python3 -m http.server 8000 -d security-lab/test-pages
```

Open `http://localhost:8000/02-phishing-form.html` or
`http://localhost:8000/03-prompt-injection.html`, then open the popup.
Do not enter real credentials. Even the safe-login fixture uses local HTTP, so
HTTP-related warnings are expected. See the [security lab](security-lab/README.md).

## Privacy and permissions

The extension uses `activeTab`, `scripting` and `storage`. Opening the popup grants
temporary access to the active tab; it does not continuously monitor browsing.

- Form checks inspect structure, such as a password field, action and method.
  They do not read typed form values.
- Hidden-text checks inspect selected hidden text and HTML comments.
- Analysis does not send addresses, page content or results to an external service.
- History stays in the browser's local extension storage. Each entry contains
  only the origin (protocol, hostname and optional port), risk, time and check type.
  Paths, queries, fragments and collected page content are not saved in history.
- History is not saved in incognito. **Clear history** removes saved checks.
  The Learn mode preference is stored separately.

See [privacy-audit.md](security-lab/privacy-audit.md) for the implementation review.

## Tests

From the repository root, using Node.js 24:

```bash
node --experimental-strip-types --test extension/tests/*.test.mjs detection-ml/rules-ts/*.test.mjs detection-ml/benchmarks/*.test.mjs security-lab/*/*.test.mjs
```

Then check types and build:

```bash
cd extension
npm run compile
npm run build
```

GitHub Actions runs project checks and separate Python experiment tests.
The Node test suite also records known gaps as TODO tests; these are not evidence
that the missing protections work. See the [evasion tests](security-lab/evasion-tests/README.md).

## Rules versus experimental ML

The extension uses rules. **The experimental ML models are not integrated into
the extension.**

Offline experiments compare URL rules and saved ML reports on a domain-separated
validation split. They exposed dataset bias: models using path features raised
alarms on all 12 selected documentation URLs and their trailing-slash controls,
but not on paired empty-path inputs. This small diagnostic is not an independent
benchmark or a measure of real-world protection.

Historical reports remain unchanged, and the held-out test split has not been
evaluated. Data and model binaries stay outside the repository.

- [Experiment notes and limitations](detection-ml/ml-python/experiment-notes.md)
- [Validation comparison](detection-ml/ml-python/VALIDATION_COMPARISON.md)
- [Path controls](detection-ml/ml-python/PATH_CONTROLS.md)
- [Reproduction instructions](detection-ml/ml-python/RUN_EXPERIMENT.md)

## Limits

Brand coverage and typo rules are limited; both false positives and missed
attacks are possible. Page checks do not inspect iframes or every way JavaScript
can submit a form. Hidden instruction detection covers selected English and
Polish patterns. It identifies warning signs; it does not prove a page is
malicious or prevent an AI assistant from following instructions.

## Team

- [KrystianRodziewicz](https://github.com/KrystianRodziewicz): security analysis and attack tests
- [Piotrit6](https://github.com/Piotrit6): detection rules and ML experiments
- [dcu111](https://github.com/dcu111): extension, popup, history and Learn mode
