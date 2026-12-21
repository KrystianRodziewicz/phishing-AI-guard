# Phishing AI Guard

Our student project: a Chrome extension that tries to tell you if a page might be phishing.
It runs fully in your browser and doesn't send anything anywhere.

It's not finished yet. Below is what works now and what we're still building.

## What works

Click the extension icon and it checks the open page right away. You can also paste an address.
It marks the part of the address that looks off, for example:

- a brand name with a typo, like `demobnak.example`
- a real brand name stuck inside someone else's domain, like `demobank.example.evil.test`
- `@` in the address, an IP address instead of a name, or plain HTTP

The initial real-brand list covers PayPal, Allegro and InPost, alongside the fictional
DemoBank fixture. It also checks ASCII lookalikes such as `p4yp4l.example`.
The list is deliberately small and incomplete: warnings are reasons to check an
address, not proof of phishing. Sources and matching limits are documented in
[REAL_BRANDS.md](detection-ml/REAL_BRANDS.md).

When you check an open tab, it also looks inside the page for:

- password forms that send your password over HTTP, to another site or in the address
- hidden text that tries to give orders to AI assistants

Every warning comes with a short explanation, and you get an overall risk: LOW, MEDIUM or HIGH.
The popup also shows your recent checks (for each site the worst result it had), and you can clear them with one click.

## What we're still working on

- comparing our rules with an ML model

## What about privacy?

We tried to make it read as little as possible.
It gets access to a tab only after you click the extension icon.
It never reads what you type into forms and it doesn't send anything.
The only thing it saves is the list of recent checks (only the site, like `https://shop.example`, the risk level and the time), in your browser only and never in incognito.
We checked this ourselves, notes are in [privacy-audit.md](security-lab/privacy-audit.md).

## Testing attacks

Attack examples use our own pages and reserved test domains (`.example`, `.test`).
Official real-brand domains are also parsed as offline test strings; tests do not
open those sites. DemoBank is a made up bank.
We also tried to fool our own analyzer and wrote down where it fails:
[evasion tests](security-lab/evasion-tests/README.md).

## Try it yourself

```
cd extension
npm ci
npm run build
```

Then open `chrome://extensions`, turn on Developer mode, click "Load unpacked"
and pick the `extension/.output/chrome-mv3` folder.

Want to learn how to spot phishing yourself? Turn on **Learn mode** at the bottom of the popup.
Every warning then explains what it means, how to check it and shows an example.

To run the tests:

```
node --experimental-strip-types --test extension/tests/*.test.mjs detection-ml/rules-ts/*.test.mjs detection-ml/benchmarks/*.test.mjs security-lab/*/*.test.mjs
```

## Who does what

- [KrystianRodziewicz](https://github.com/KrystianRodziewicz): security part and attack tests
- [Piotrit6](https://github.com/Piotrit6): detection rules and ML
- [dcu111](https://github.com/dcu111): the extension and popup
