# Fooling the URL analyzer

Here we check if someone can fake the DemoBank address so well that the analyzer
in `extension/lib/url-analyzer.ts` notices nothing.
We use only `.example` and `.test` domains and DemoBank, a made up bank.

The cases are in `url-evasion-cases.json` and the test is in `url-evasion.test.mjs`.

```
node --experimental-strip-types --test security-lab/evasion-tests/url-evasion.test.mjs
```

## How to read the test

- `knownGap: false` is a case the analyzer gets right today.
  A normal test makes sure it stays that way.
- `knownGap: true` is a known gap. The test is marked as `todo`,
  so it shows the problem but does not block CI.
- When someone fixes a gap, the test "The list of known gaps is up to date"
  says which one. Then change its `knownGap` to `false`.

## Gaps we found (2026-12-10)

| Address | Trick | Why it works |
|---|---|---|
| `demo-bank.example` | hyphen in the name | the host is split at `.` and `-`, and no part looks like `demobank` |
| `demo.bank.example` | dot in the name | same as above |
| `d.e.m.o.b.a.n.k.example` | dot after every letter | same as above |
| `dem0b4nk.example` | 0 for o, 4 for a | the typo check allows only one change |
| `d3m0bank.example` | 3 for e, 0 for o | same as above |
| `dernobank.example` | rn looks like m | two letters for one is more than one change |
| `clemobank.example` | cl looks like d | same as above |
| `dеmоbаnk.example` (Cyrillic) | three Cyrillic letters | the punycode `xn--dmbnk-6ve6a3e` does not look like the brand |
| `dmeobnak.example` | two pairs of letters swapped | the typo check allows only one swap |
| `dem0-bank.example` | digit and hyphen | both tricks at once |
| `login-secure.evil.test/demobank/login` | brand in the path | the analyzer looks only at the host, this is by design |

Fun fact: `dеmobank.example` with one Cyrillic letter is detected,
but only by luck. Its punycode is `xn--dmobank-7gg`, and `dmobank`
is `demobank` without one letter.

## Ideas for fixes

1. **Join the parts of the host.** Remove `-` and `.` from the name
   before the main domain and then compare (`demo-bank` becomes `demobank`).
   This catches the first three gaps, and `dem0-bank` together with point 2.
2. **Replace similar characters before comparing.** `0` with `o`, `4` with `a`,
   `3` with `e`, `1` with `l`, `rn` with `m`, `cl` with `d`, `vv` with `w`.
   PR #10 does this for `0` and `4`, but the analyzer does not use it yet.
   When it does, it will catch `dem0b4nk`, but still not `d3m0bank`.
3. **Check Cyrillic before punycode.** Replace Cyrillic letters that look
   like Latin ones (`а е о р с х`) and only then compare with the brand.
   Another option: always warn when a host mixes alphabets.
4. **Allow more than one change.** Accept two changes for names with
   8 letters or more. This catches `dmeobnak`. We need to check that
   it does not give false alarms on normal domains.
5. **Brand in the path** could give a weak LOW hint, but only together
   with another signal. The path alone is not enough.

## What the analyzer does well

It catches one replaced or added letter, capital letters,
the real domain before a foreign one (`demobank.example.evil.test`),
an encoded dot `%2e`, the real domain before `@`,
and an IP address written as a number, in hex or as IPv6.

The browser changes full width letters, the Chinese full stop `。`
and a dot at the end to `demobank.example`.
That is the real domain, so no warning is correct here.
