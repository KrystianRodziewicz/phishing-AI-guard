import test from "node:test";
import assert from "node:assert/strict";
import { getLesson } from "../lib/education.ts";
import { analyzeUrlResult } from "../../detection-ml/rules-ts/url-analysis-result.ts";

test("a warning from the analyzer has a lesson", () => {
  const result = analyzeUrlResult("http://demobnak.example/login");
  assert.equal(result.ok, true);
  assert.ok(result.warnings.length > 0);

  for (const warning of result.warnings) {
    const lesson = getLesson(warning.code);
    assert.ok(lesson, "No lesson for " + warning.code);
    for (const field of ["title", "whatItMeans", "howToCheck", "example"]) {
      assert.equal(typeof lesson[field], "string");
    }
  }
});

test("an unknown code has no lesson", () => {
  assert.equal(getLesson("no_such_code"), null);
});

test("names from the object prototype are not lessons", () => {
  assert.equal(getLesson("toString"), null);
  assert.equal(getLesson("__proto__"), null);
});
