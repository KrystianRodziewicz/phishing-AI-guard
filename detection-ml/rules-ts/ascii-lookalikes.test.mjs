import test from "node:test";
import assert from "node:assert/strict";
import { matchAsciiLookalike } from "./ascii-lookalikes.ts";

test("Matches zero instead of o", () => {
  const result = matchAsciiLookalike("dem0bank", "demobank");

  assert.ok(result);
  assert.deepEqual(result.replacements, [
    { index: 3, from: "0", to: "o" }
  ]);
});

test("Matches two simultaneous substitutions", () => {
  const result = matchAsciiLookalike("dem0b4nk", "demobank");

  assert.ok(result);
  assert.equal(result.brand, "demobank");
  assert.deepEqual(result.replacements, [
    { index: 3, from: "0", to: "o" },
    { index: 5, from: "4", to: "a" }
  ]);
});

test("Does not flag an exact brand token", () => {
  assert.equal(
    matchAsciiLookalike("demobank", "demobank"),
    null
  );
});

test("Handles uppercase letters", () => {
  assert.ok(
    matchAsciiLookalike("DEM0B4NK", "DemoBank")
  );
});

test("Does not match an unrelated token", () => {
  assert.equal(
    matchAsciiLookalike("booksh0p", "demobank"),
    null
  );
});

test("Rejects extra letters", () => {
  assert.equal(
    matchAsciiLookalike("dem0b4nkextra", "demobank"),
    null
  );
});

test("Rejects a full URL instead of a token", () => {
  assert.equal(
    matchAsciiLookalike(
      "https://dem0b4nk.example",
      "demobank"
    ),
    null
  );
});

test("Does not claim Unicode support", () => {
  // The second character is Cyrillic e.
  assert.equal(
    matchAsciiLookalike("d\u0435m0b4nk", "demobank"),
    null
  );
});

test("Skips short brand names", () => {
  assert.equal(
    matchAsciiLookalike("b4nk", "bank"),
    null
  );
});
