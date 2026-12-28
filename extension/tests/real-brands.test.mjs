import test from "node:test";
import assert from "node:assert/strict";
import { BRANDS } from "../lib/brands.ts";
import { analyzeUrl } from "../lib/url-analyzer.ts";
import { analyzeUrlResult } from "../../detection-ml/rules-ts/url-analysis-result.ts";
import { getAddressView } from "../lib/address-parts.ts";

const realBrands = BRANDS.filter(brand => brand.token !== "demobank");
const brandSignals = url => analyzeUrl(url).signals.filter(s => s.brand);

for (const domain of [
  "allegrolokalnie.pl", "allegro.eu", "allegro.sk", "allegro.hu",
  "inpost.it", "inpost.co.uk",
]) {
  test("Reported official-domain false positive stays fixed: " + domain, () => {
    const official = analyzeUrlResult("https://" + domain + "/login");
    assert.equal(official.ok, true);
    assert.deepEqual(official.warnings, []);

    // The listed name in userinfo must not exempt the actual foreign host.
    const deceptive = analyzeUrlResult("https://" + domain + "@" + domain + ".evil.test/login");
    assert.equal(deceptive.ok, true);
    assert.ok(deceptive.warnings.some(w => w.code === "brand_name_outside_official_domain"));
    assert.ok(deceptive.warnings.some(w => w.code === "userinfo_in_url"));
  });
}

test("The curated list contains three distinct real brands with valid domains", () => {
  assert.equal(realBrands.length, 3);
  assert.equal(new Set(BRANDS.map(b => b.token)).size, BRANDS.length);
  for (const brand of realBrands) {
    assert.match(brand.token, /^[a-z]{6,}$/);
    assert.ok(brand.officialDomains.length);
    for (const domain of brand.officialDomains) {
      assert.equal(new URL("https://" + domain).hostname, domain);
      assert.ok(domain.includes("."));
    }
  }
});

for (const brand of realBrands) {
  for (const domain of brand.officialDomains) {
  for (const host of [domain, "login." + domain, domain.toUpperCase() + "."]) {
    test("No brand warning on listed domain: " + host, () => {
      assert.deepEqual(brandSignals("https://" + host), []);
    });
  }
  for (const host of [
    domain + ".evil.test",
    "login-" + domain,
    brand.token + "-verify.example",
    brand.token + ".example",
  ]) {
    test("Warns about brand outside its listed domain: " + host, () => {
      const signals = brandSignals("https://" + host);
      assert.equal(signals.length, 1);
      assert.equal(signals[0].brand, brand.name);
      assert.equal(signals[0].code, "brand_name_outside_official_domain");
    });
  }
  test("Official " + brand.name + " host still checks HTTP and userinfo", () => {
    assert.deepEqual(
      analyzeUrl("http://user@" + domain).signals.map(s => s.code).sort(),
      ["http_address", "userinfo_in_url"],
    );
  });
  }
  test("Ignores " + brand.name + " in path, query and fragment", () => {
    assert.deepEqual(
      brandSignals("https://example.com/" + brand.token +
        "?brand=" + brand.token + "#" + brand.token), [],
    );
  });
}

for (const [token, brand] of [
  ["p4yp4l", "PayPal"], ["4llegr0", "Allegro"], ["inp0st", "InPost"],
  ["dem0b4nk", "DemoBank"],
]) {
  test("ASCII match reaches the contract and popup highlighting: " + token, () => {
    const result = analyzeUrlResult("https://" + token + ".example");
    assert.equal(result.ok, true);
    assert.equal(result.riskLevel, "MEDIUM");
    assert.equal(result.warnings.length, 1);
    const warning = result.warnings[0];
    assert.equal(warning.code, "brand_typo_candidate");
    assert.equal(warning.category, "brand_mismatch");
    assert.equal(warning.details.brand, brand);
    assert.equal(warning.details.matchedToken, token);
    assert.equal(warning.details.matchMethod, "ascii_lookalike");
    const replacements = JSON.parse(warning.details.replacements);
    assert.ok(replacements.length > 0);
    for (const change of replacements) {
      assert.equal(token[change.index], change.from);
      assert.ok(["0", "4"].includes(change.from));
    }
    assert.deepEqual(getAddressView(result).parts.filter(p => p.risk), [
      { text: token, risk: "MEDIUM" },
    ]);
  });
}

test("Only one warning per brand even when the ASCII match is also a single typo", () => {
  const signals = brandSignals("https://inp0st-inp0st.example");
  assert.equal(signals.length, 1);
  assert.equal(signals[0].brand, "InPost");
});

test("Official-domain exclusion applies only to its own brand", () => {
  const signals = brandSignals("https://allegro.paypal.com");
  assert.equal(signals.length, 1);
  assert.equal(signals[0].brand, "Allegro");
});

for (const host of [
  "bookshop.example", "paypalobjects.com", "allegrogroup.com",
  "inpostpay.pl", "p4yp4lextra.example",
  "xn--p4yp4l-9za.example",
]) {
  test("Does not flag a listed domain or an unrelated token: " + host, () => {
    assert.deepEqual(brandSignals("https://" + host), []);
  });
}

test("Existing ordinary typo matching still works for a real brand", () => {
  const signals = brandSignals("https://payapl.example");
  assert.equal(signals.length, 1);
  assert.equal(signals[0].brand, "PayPal");
  assert.equal(signals[0].typo_type, "transposition");
});

for (const [host, brand] of [
  ["paypallogin.example", "PayPal"],
  ["securepaypal.example", "PayPal"],
  ["allegrologin.example", "Allegro"],
  ["secureinpost.example", "InPost"],
  ["demobanklogin.example", "DemoBank"],
  ["myallegroblog.example", "Allegro"],
]) {
  test("Preserves embedded-name detection: " + host, () => {
    const signals = brandSignals("https://" + host);
    assert.equal(signals.length, 1);
    assert.equal(signals[0].brand, brand);
    assert.equal(signals[0].code, "brand_name_outside_official_domain");
  });
}
