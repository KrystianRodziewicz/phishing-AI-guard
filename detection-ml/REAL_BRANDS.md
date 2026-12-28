# Curated brands and ASCII lookalikes

The URL analyzer now uses the matcher from PR #10. It detects `0 -> o` and
`4 -> a`, including multiple replacements in one hostname token.
The existing `brand_typo_candidate` warning stays MEDIUM and reaches the popup
through the current adapter and result contract. The matched token is highlighted;
replacement positions are preserved as a JSON string in warning details.
No new permissions, network requests, model inference or dependency changes are added.

## Initial real-brand list

Manually checked against the following first-party pages on 2026-12-19:

| Brand | Listed domain | Source |
| --- | --- | --- |
| PayPal | paypal.com | https://www.paypal.com/security |
| Allegro | allegro.pl | https://allegro.pl/dla-kupujacych/bezpieczenstwo |
| InPost | inpost.pl | https://inpost.pl/bezpieczenstwo-z-inpost |

DemoBank and demobank.example remain fictional regression fixtures.
The list is in `extension/lib/brands.ts`. Adding a brand requires a source,
official-domain and subdomain controls, foreign-domain examples and typo tests.
This initial list does not enumerate every domain, country site or partner of
these organizations. Names can also be used legitimately by unrelated sites.
Being outside this list is a reason to check an address, not proof of phishing.

## Matching and limits

- Parse the actual hostname using URL; ignore path, query and fragment for brand matching.
- Preserve substring detection for exact brand names of at least six letters,
  including concatenations such as `paypallogin` and `securepaypal`.
  This also preserves the existing `demobanklogin` behavior.
- Check those tokens for one ordinary typo or the limited ASCII replacements.
  At most one brand signal is emitted per brand.
- For a listed domain and its dot-separated subdomains, skip only that brand's
  rules. HTTP, userinfo and other brands are still checked.
- A hyphenated prefix or foreign domain appended after a listed domain does not
  qualify for that exemption.
- Ordinary typo and ASCII lookalike matching still require a complete hostname
  token. Split brand names and general Unicode confusables remain outside scope.
- Substring hints can also flag legitimate unrelated names such as
  `myallegroblog.example`. They are review prompts, not confirmed impersonation.
- Names of at least six ASCII letters are required by the PR #10 matcher.
- The new digit matcher skips punycode labels instead of interpreting their
  hyphen-separated pieces as ASCII lookalikes. The older typo rules are unchanged.
- No signal does not mean safe; a listed domain is not a security certification.

The previous `dem0b4nk.example` known gap is now a regression case.
Other known gaps remain documented in the security lab.
Historical ML/rule comparison reports are not modified or relabeled as evaluations
of these new rules. The held-out test data is not used.

## Verification

Run from the repository root with Node 24:

    node --experimental-strip-types --test extension/tests/*.test.mjs detection-ml/rules-ts/*.test.mjs detection-ml/benchmarks/*.test.mjs security-lab/*/*.test.mjs

Then in `extension`, run `npm ci`, `npm run compile` and `npm run build`.
The tests cover real-brand official domains, suffix boundaries, other URL
components, unchanged generic signals, ASCII replacements and popup highlighting.
All attack examples are parsed as strings on reserved test domains; they are not opened.

## Review update (2026-12-21)

Expanded the listed domains to address the review of #24:

| Brand | Added domains | First-party evidence |
| --- | --- | --- |
| PayPal | paypal.me | https://www.paypal.com/paypalme/ |
| PayPal | paypalobjects.com | https://developer.paypal.com/payment-links-buttons/troubleshooting/ |
| Allegro | allegro.cz | https://allegro.pl/regulamin/cz |
| Allegro | allegrogroup.com | https://about.allegro.eu/static-files/f7ac322f-da6b-4db8-b9bc-664e019756fa (group reporting channel on whistleblowing.allegrogroup.com) |
| InPost | inpost.eu | https://inpost.pl/en/about-inpost |
| InPost | inpostpay.pl | https://inpost.pl/bezpieczenstwo-z-inpost (links to InPost Pay) |

These entries remove only the corresponding brand-name hint. A PayPal.Me profile
or marketplace seller can still be dishonest; a listed domain is not a guarantee
about its user-generated content or transactions. Generic and page-level warnings
remain active.

Regression controls cover every listed domain, a subdomain, trailing-dot/case
normalization, appended foreign domains, hyphenated suffix tricks and HTTP/userinfo.
Historical reports and model files remain unchanged.

## Country-domain update (2026-12-27)

Added six domains after reported false positives on official services:

| Brand | Added domains | First-party evidence |
| --- | --- | --- |
| Allegro | allegrolokalnie.pl | [Allegro Help links to Allegro Lokalnie](https://allegro.pl/pomoc/dla-kupujacych/zakupy-na-allegro-lokalnie/jak-kupowac-w-ogloszeniach-na-allegro-lokalnie-0KBgn0eejH8) |
| Allegro | allegro.eu, allegro.sk, allegro.hu | [Corporate site on about.allegro.eu and country platforms](https://about.allegro.eu/who-we-are/) |
| InPost | inpost.it, inpost.co.uk | [Group site links to Italy and UK](https://inpost.eu/) |

These additions use the existing exact-domain or dot-separated-subdomain check.
They do not change warning levels or exempt other signals. Regression tests cover
all listed roots and subdomains, case/trailing-dot normalization, foreign suffixes,
hyphenated prefixes and HTTP/userinfo. The six reported cases also pass through the
result adapter, including deceptive URLs that place the listed name in userinfo.
All test URLs are parsed offline. No site reputation or ownership lookup runs in
the extension, and the list still needs manual maintenance.
