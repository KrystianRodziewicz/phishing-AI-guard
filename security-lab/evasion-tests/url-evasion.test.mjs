import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeUrl } from "../../extension/lib/url-analyzer.ts";

const cases = JSON.parse(
  readFileSync(new URL("./url-evasion-cases.json", import.meta.url), "utf8")
);

const statuses = ["signals_found", "no_signals_found", "invalid_input"];

test("Lista przypadków jest poprawna", () => {
  assert.ok(Array.isArray(cases) && cases.length > 0);
  assert.equal(
    new Set(cases.map(item => item.name)).size,
    cases.length,
    "Nazwy przypadków muszą być unikalne"
  );

  for (const item of cases) {
    assert.ok(item.name && item.url && item.technique, item.name);
    assert.ok(statuses.includes(item.expected), item.name);
    assert.equal(typeof item.knownGap, "boolean", item.name);
  }
});

// Próby, które analizator dziś łapie. Pilnują, żeby tak zostało.
for (const item of cases.filter(item => !item.knownGap)) {
  test(item.name, () => {
    assert.equal(analyzeUrl(item.url).status, item.expected, item.url);
  });
}

// Znane luki. Pokazują, co analizator powinien robić.
// Jako "todo" nie blokują CI.
for (const item of cases.filter(item => item.knownGap)) {
  test(item.name, { todo: "znana luka, opis w README" }, () => {
    assert.equal(analyzeUrl(item.url).status, item.expected, item.url);
  });
}

// Gdy ktoś naprawi lukę, ten test o tym powie,
// żeby lista w JSON i README zostały aktualne.
test("Lista znanych luk jest aktualna", () => {
  const fixed = cases
    .filter(item => item.knownGap)
    .filter(item => analyzeUrl(item.url).status === item.expected)
    .map(item => item.name);

  assert.deepEqual(
    fixed,
    [],
    "Te luki są już naprawione. Zmień im knownGap na false: " +
      fixed.join(", ")
  );
});
