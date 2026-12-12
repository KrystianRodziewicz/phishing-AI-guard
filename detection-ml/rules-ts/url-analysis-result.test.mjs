import test from "node:test";
import assert from "node:assert/strict";
import { analyzeUrlResult } from "./url-analysis-result.ts";

function success(input) {
  const result = analyzeUrlResult(input);
  assert.equal(result.ok, true);
  return result;
}

test("A valid address returns the full result", () => {
  const result = success("https://example.com");

  assert.equal(result.url, "https://example.com/");
  assert.equal(result.source, "rules");
  assert.equal(result.riskLevel, "LOW");
  assert.deepEqual(result.warnings, []);
  assert.equal(
    new Date(result.timestamp).toISOString(),
    result.timestamp
  );
});

test("Invalid input returns ok false and a message", () => {
  for (const input of [
    "",
    null,
    123,
    "import ipaddress",
    "https://example..com",
    "ftp://example.com"
  ]) {
    const result = analyzeUrlResult(input);

    assert.equal(result.ok, false);
    assert.equal(typeof result.error, "string");
    assert.ok(result.error.length > 0);
    assert.deepEqual(
      Object.keys(result).sort(),
      ["error", "ok"]
    );
  }
});

test("An address without a protocol is normalized", () => {
  const result = success("example.com");
  assert.equal(result.url, "https://example.com/");
});

test("MEDIUM wins over LOW", () => {
  const result = success("http://demobnak.example");

  assert.equal(result.riskLevel, "MEDIUM");
  assert.equal(result.warnings.length, 2);
});

test("Two LOW warnings do not make HIGH", () => {
  const result = success("http://127.0.0.1/login");

  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.warnings.length, 2);
});

test("Details contain the brand outside its official domain", () => {
  const result = success(
    "https://login-demobank.example"
  );

  const warning = result.warnings.find(
    item => item.code === "brand_name_outside_official_domain"
  );

  assert.ok(warning);
  assert.equal(warning.details.brand, "DemoBank");
  assert.equal(
    warning.details.hostname,
    "login-demobank.example"
  );
});

test("Details explain the kind of typo", () => {
  const result = success("https://demobnak.example");

  const warning = result.warnings.find(
    item => item.code === "brand_typo_candidate"
  );

  assert.ok(warning);
  assert.equal(warning.details.brand, "DemoBank");
  assert.equal(warning.details.matchedToken, "demobnak");
  assert.equal(warning.details.typoType, "transposition");
});

test("The result has no login data from the address", () => {
  const result = success(
    "https://demoUser:demoSecret@demo.example/login"
  );

  assert.equal(
    result.url,
    "https://demo.example/login"
  );

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("demoUser"), false);
  assert.equal(serialized.includes("demoSecret"), false);

  const warning = result.warnings.find(
    item => item.code === "userinfo_in_url"
  );

  assert.ok(warning);
  assert.equal(warning.evidence, "demo.example");
  assert.equal(warning.details.hostname, "demo.example");
});

test("The full result has no fields from the old format", () => {
  const result = success("https://example.com");

  for (const field of ["riskScore", "status", "signals"]) {
    assert.equal(Object.hasOwn(result, field), false);
  }
});

test("The result drops the query and fragment with tokens", () => {
  const cases = [
    "https://demo.example/reset?token=querySecret",
    "https://demo.example/reset#token=fragmentSecret",
    "https://demoUser:demoSecret@demo.example/reset?token=querySecret#token=fragmentSecret"
  ];

  for (const input of cases) {
    const result = success(input);

    assert.equal(result.url, "https://demo.example/reset");

    const serialized = JSON.stringify(result);
    for (const secret of [
      "demoUser",
      "demoSecret",
      "querySecret",
      "fragmentSecret"
    ]) {
      assert.equal(serialized.includes(secret), false);
    }
  }

  const withUserinfo = success(cases[2]);
  assert.ok(
    withUserinfo.warnings.some(
      warning => warning.code === "userinfo_in_url"
    )
  );
});

test("Unusual invalid input returns a controlled error", async (t) => {
  const cases = [
    ["undefined", undefined],
    ["object", {}],
    ["array", []],
    ["boolean", true],
    ["protocol only", "https://"],
    ["wrong port", "https://example.com:99999"],
    ["unclosed IPv6", "http://[::1"],
    ["new line in the host", "https://exam\nple.com"],
    ["label that is too long", `https://${"a".repeat(64)}.example`]
  ];

  for (const [name, input] of cases) {
    await t.test(name, () => {
      const result = analyzeUrlResult(input);

      assert.equal(result.ok, false);
      assert.equal(typeof result.error, "string");
      assert.ok(result.error.length > 0);
      assert.deepEqual(
        Object.keys(result).sort(),
        ["error", "ok"]
      );
    });
  }
});
