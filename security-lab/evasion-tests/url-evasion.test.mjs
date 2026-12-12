import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeUrl } from "../../extension/lib/url-analyzer.ts";

const cases = JSON.parse(
  readFileSync(new URL("./url-evasion-cases.json", import.meta.url), "utf8")
);

const statuses = ["signals_found", "no_signals_found", "invalid_input"];

test("The list of cases is valid", () => {
  assert.ok(Array.isArray(cases) && cases.length > 0);
  assert.equal(
    new Set(cases.map(item => item.name)).size,
    cases.length,
    "Case names must be unique"
  );

  for (const item of cases) {
    assert.ok(item.name && item.url && item.technique, item.name);
    assert.ok(statuses.includes(item.expected), item.name);
    assert.equal(typeof item.knownGap, "boolean", item.name);
  }
});

// Tricks the analyzer catches today. These tests keep it that way.
for (const item of cases.filter(item => !item.knownGap)) {
  test(item.name, () => {
    assert.equal(analyzeUrl(item.url).status, item.expected, item.url);
  });
}

// Known gaps. They show what the analyzer should do.
// They are marked as "todo", so they do not block CI.
for (const item of cases.filter(item => item.knownGap)) {
  test(item.name, { todo: "known gap, see README" }, () => {
    assert.equal(analyzeUrl(item.url).status, item.expected, item.url);
  });
}

// When someone fixes a gap, this test will say so,
// so the JSON list and the README stay up to date.
test("The list of known gaps is up to date", () => {
  const fixed = cases
    .filter(item => item.knownGap)
    .filter(item => analyzeUrl(item.url).status === item.expected)
    .map(item => item.name);

  assert.deepEqual(
    fixed,
    [],
    "These gaps are already fixed. Set their knownGap to false: " +
      fixed.join(", ")
  );
});
