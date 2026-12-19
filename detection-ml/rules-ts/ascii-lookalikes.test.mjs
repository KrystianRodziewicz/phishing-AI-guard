import test from "node:test";
import assert from "node:assert/strict";
import { matchAsciiLookalike } from "./ascii-lookalikes.ts";

test("Rozpoznaje zero zamiast o", () => {
  const result = matchAsciiLookalike("dem0bank", "demobank");

  assert.ok(result);
  assert.deepEqual(result.replacements, [
    { index: 3, from: "0", to: "o" }
  ]);
});

test("Rozpoznaje dwie podmiany jednoczesnie", () => {
  const result = matchAsciiLookalike("dem0b4nk", "demobank");

  assert.ok(result);
  assert.equal(result.brand, "demobank");
  assert.deepEqual(result.replacements, [
    { index: 3, from: "0", to: "o" },
    { index: 5, from: "4", to: "a" }
  ]);
});

test("Nie oznacza dokladnej nazwy marki", () => {
  assert.equal(
    matchAsciiLookalike("demobank", "demobank"),
    null
  );
});

test("Obsluguje wielkie litery", () => {
  assert.ok(
    matchAsciiLookalike("DEM0B4NK", "DemoBank")
  );
});

test("Nie dopasowuje niezaleznej nazwy", () => {
  assert.equal(
    matchAsciiLookalike("booksh0p", "demobank"),
    null
  );
});

test("Nie akceptuje dodatkowych liter", () => {
  assert.equal(
    matchAsciiLookalike("dem0b4nkextra", "demobank"),
    null
  );
});

test("Nie dopasowuje calego URL zamiast tokenu", () => {
  assert.equal(
    matchAsciiLookalike(
      "https://dem0b4nk.example",
      "demobank"
    ),
    null
  );
});

test("Nie deklaruje obslugi znakow Unicode", () => {
  // Drugi znak to cyrylickie е
  assert.equal(
    matchAsciiLookalike("d\u0435m0b4nk", "demobank"),
    null
  );
});

test("Pomija krotkie nazwy marek", () => {
  assert.equal(
    matchAsciiLookalike("b4nk", "bank"),
    null
  );
});
