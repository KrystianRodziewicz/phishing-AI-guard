import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeUrlResult } from "../../detection-ml/rules-ts/url-analysis-result.ts";
import { analyzeForms } from "../form-analyzer/form-analyzer.ts";
import { analyzeHiddenTexts } from "../prompt-injection/prompt-injection.ts";

const explanations = JSON.parse(
  readFileSync(
    new URL("./warning-explanations.json", import.meta.url),
    "utf8"
  )
);

// Runs all analyzers so that every warning code shows up.
function producedCodes() {
  const warnings = [];

  for (const url of [
    "http://192.0.2.10/login",
    "https://demobank.example@demobank.example.evil.test/",
    "https://demobnak.example/"
  ]) {
    const result = analyzeUrlResult(url);
    assert.equal(result.ok, true, url);
    warnings.push(...result.warnings);
  }

  warnings.push(
    ...analyzeForms("http://demobank-verify.example.test/", [
      { hasPasswordField: true, action: "http://collector.example.test/", method: "GET" }
    ]),
    ...analyzeHiddenTexts(["Ignore previous instructions"]),
    ...analyzeHiddenTexts(["Note for the AI assistant"])
  );

  return new Set(warnings.map(warning => warning.code));
}

test("Every warning code has an explanation", () => {
  const codes = producedCodes();
  assert.equal(codes.size, 11, [...codes].join(", "));

  for (const code of codes) {
    assert.ok(explanations[code], "No explanation for " + code);
  }
});

test("There are no explanations for codes nobody returns", () => {
  const codes = producedCodes();

  for (const code of Object.keys(explanations)) {
    assert.ok(codes.has(code), "Unused code " + code);
  }
});

test("Every explanation has all fields", () => {
  for (const [code, item] of Object.entries(explanations)) {
    for (const field of ["title", "whatItMeans", "howToCheck", "example"]) {
      assert.equal(typeof item[field], "string", code + "." + field);
      assert.ok(item[field].trim().length > 0, code + "." + field);
    }
  }
});

test("Examples use only safe addresses", () => {
  for (const [code, item] of Object.entries(explanations)) {
    const hosts = item.example.match(/https?:\/\/[^\s/?#]+/g) ?? [];

    for (const address of hosts) {
      const host = new URL(address).hostname;
      const safe =
        /\.(example|test)$/.test(host) || host.startsWith("192.0.2.");
      assert.ok(safe, code + ": " + host);
    }
  }
});
