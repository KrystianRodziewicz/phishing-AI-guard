import test from "node:test";
import assert from "node:assert/strict";
import { analyzeUrlWarnings } from "./url-warning-adapter.ts";

test("The official domain gives no warnings", () => {
  const result = analyzeUrlWarnings(
    "https://demobank.example"
  );

  assert.equal(result.status, "no_signals_found");
  assert.deepEqual(result.warnings, []);
});

test("A typo gets the brand_mismatch category", () => {
  const result = analyzeUrlWarnings(
    "https://demobnak.example"
  );

  const warning = result.warnings.find(
    item => item.code === "brand_typo_candidate"
  );

  assert.ok(warning);
  assert.equal(warning.category, "brand_mismatch");
  assert.equal(warning.severity, "MEDIUM");
  assert.equal(warning.evidence, "demobnak.example");
  assert.equal(
    warning.explanation,
    result.signals[0].message
  );
});

test("Every current rule has a mapping", () => {
  const cases = [
    ["http://example.com", "http_address", "domain"],
    ["https://127.0.0.1", "ip_address_host", "domain"],
    [
      "https://name@demo.example",
      "userinfo_in_url",
      "domain"
    ],
    [
      "https://login-demobank.example",
      "brand_name_outside_official_domain",
      "brand_mismatch"
    ]
  ];

  for (const [url, code, category] of cases) {
    const result = analyzeUrlWarnings(url);
    const warning = result.warnings.find(
      item => item.code === code
    );

    assert.ok(warning, code);
    assert.equal(warning.category, category);
    assert.ok(warning.title);
    assert.ok(warning.explanation);
  }
});

test("Two warnings have separate codes", () => {
  const result = analyzeUrlWarnings(
    "http://127.0.0.1/login"
  );

  assert.equal(result.warnings.length, 2);
  assert.equal(
    new Set(result.warnings.map(item => item.code)).size,
    2
  );
});

test("An invalid address keeps the error status", () => {
  const result = analyzeUrlWarnings(
    "https://example..com"
  );

  assert.equal(result.status, "invalid_input");
  assert.ok(result.message);
  assert.deepEqual(result.warnings, []);
});

test("Warnings have no login data", () => {
  const result = analyzeUrlWarnings(
    "https://user:secret@demo.example/login?token=private"
  );

  assert.equal(result.hostname, "demo.example");
  assert.equal(result.warnings.length, 1);
  assert.equal(
    result.warnings[0].evidence,
    "demo.example"
  );

  const serialized = JSON.stringify(result.warnings);
  assert.equal(serialized.includes("secret"), false);
  assert.equal(serialized.includes("token=private"), false);
});
