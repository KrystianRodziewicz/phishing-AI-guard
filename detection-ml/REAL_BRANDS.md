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
- Match exact brand names only as whole dot/hyphen-separated tokens, rather than
  anywhere inside a longer word. This also applies to the DemoBank fixture.
- Check those tokens for one ordinary typo or the limited ASCII replacements.
  At most one brand signal is emitted per brand.
- For a listed domain and its dot-separated subdomains, skip only that brand's
  rules. HTTP, userinfo and other brands are still checked.
- A hyphenated prefix or foreign domain appended after a listed domain does not
  qualify for that exemption.
- Tokens must match in full. Embedded names, concatenated login suffixes, split
  brand names and general Unicode confusables are outside this matcher's scope.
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
