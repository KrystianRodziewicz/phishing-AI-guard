import test from "node:test";
import assert from "node:assert/strict";
import { analyzeUrlResult } from "./url-analysis-result.ts";

function success(input) {
  const result = analyzeUrlResult(input);
  assert.equal(result.ok, true);
  return result;
}

test("Poprawny adres zwraca pelny wynik", () => {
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

test("Bledne dane zwracaja ok false i komunikat", () => {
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

test("Adres bez protokolu jest normalizowany", () => {
  const result = success("example.com");
  assert.equal(result.url, "https://example.com/");
});

test("MEDIUM ma pierwszenstwo przed LOW", () => {
  const result = success("http://demobnak.example");

  assert.equal(result.riskLevel, "MEDIUM");
  assert.equal(result.warnings.length, 2);
});

test("Dwie wskazowki LOW nie tworza HIGH", () => {
  const result = success("http://127.0.0.1/login");

  assert.equal(result.riskLevel, "LOW");
  assert.equal(result.warnings.length, 2);
});

test("Details zawiera marke spoza oficjalnej domeny", () => {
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

test("Details wyjasnia rodzaj literowki", () => {
  const result = success("https://demobnak.example");

  const warning = result.warnings.find(
    item => item.code === "brand_typo_candidate"
  );

  assert.ok(warning);
  assert.equal(warning.details.brand, "DemoBank");
  assert.equal(warning.details.matchedToken, "demobnak");
  assert.equal(warning.details.typoType, "transposition");
});

test("Wynik nie zawiera danych logowania z adresu", () => {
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

test("Pelny wynik nie zawiera starego formatu", () => {
  const result = success("https://example.com");

  for (const field of ["riskScore", "status", "signals"]) {
    assert.equal(Object.hasOwn(result, field), false);
  }
});

test("Wynik usuwa query i fragment z tokenami", () => {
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

test("Nietypowe bledne wejscia zwracaja kontrolowany blad", async (t) => {
  const cases = [
    ["undefined", undefined],
    ["obiekt", {}],
    ["tablica", []],
    ["boolean", true],
    ["sam protokol", "https://"],
    ["bledny port", "https://example.com:99999"],
    ["niezamkniety IPv6", "http://[::1"],
    ["nowa linia w hoscie", "https://exam\nple.com"],
    ["za dluga etykieta", `https://${"a".repeat(64)}.example`]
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
