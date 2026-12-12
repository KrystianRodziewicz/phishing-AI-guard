# Security lab

The security part of the project: detecting attacks on a page, trying to fool
our own analyzer and checking privacy. We test only on our own pages
and on the domains `.example` and `.test`.

Every analyzer returns warnings in the `AnalysisWarning` format
from `docs/analysis-contract.ts`.

## What is here

| Folder | What it does |
|---|---|
| `form-analyzer/` | checks forms with a password field: HTTP, sending to another domain, the GET method |
| `prompt-injection/` | looks for hidden orders for AI assistants |
| `evasion-tests/` | addresses that pretend to be DemoBank and a list of gaps in the URL analyzer |
| `education-data/` | a simple explanation of every warning code, for the education mode |
| `test-pages/` | test pages: safe login, phishing form, prompt injection |
| `privacy-audit.md` | what the extension reads and what it does not |

## Warning codes

| Code | Category | Level |
|---|---|---|
| `password_on_http_page` | `form` | HIGH |
| `password_sent_over_http` | `form` | HIGH |
| `password_sent_to_other_site` | `form` | MEDIUM |
| `password_sent_via_get` | `form` | HIGH |
| `hidden_prompt_injection` | `prompt_injection` | HIGH |
| `hidden_ai_text` | `prompt_injection` | MEDIUM |

## How it works with the popup

Each analyzer has two parts. The `collect...InPage` function runs inside
the page and collects data. The `analyze...` function runs in the popup
and returns warnings. This way we can test the analysis without a browser.

`extension/lib/page-checks.ts` connects both parts. It runs them when you click
"Check this page", adds the warnings to the URL result and counts
the risk level again from all warnings.

## Known limits

- We do not look inside iframes, so a phishing form in a frame is missed.
- If a form has no `method` and no `action`, we do not warn about GET.
  JavaScript usually sends such forms and we can't see how.
- Orders for AI are detected only in English and Polish.

## Tests

```
node --experimental-strip-types --test security-lab/*/*.test.mjs
```

The extension does not check files from disk (`file://`), so the test pages
need a local server, for example
`python -m http.server 8000 -d security-lab/test-pages`.
Then open `http://localhost:8000/02-phishing-form.html`.
