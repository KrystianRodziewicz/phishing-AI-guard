import test from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_LIMIT,
  addToHistory,
  readHistory,
  toHistoryEntry,
} from "../lib/history.ts";
import { analyzeUrlResult } from "../../detection-ml/rules-ts/url-analysis-result.ts";

function check(address) {
  const result = analyzeUrlResult(address);
  assert.equal(result.ok, true);
  return result;
}

function entry(site, checked = "page", risk = null, time = "2026-12-17T10:00:00.000Z") {
  return { site, risk, time, checked };
}

test("history keeps only the site, risk, time and what was checked", () => {
  const result = check("http://user:secret@demobank.example/login?token=abc#code");
  const saved = toHistoryEntry(result, "page");

  assert.deepEqual(Object.keys(saved).sort(), ["checked", "risk", "site", "time"]);
  assert.equal(saved.site, "http://demobank.example");
  assert.equal(saved.risk, result.riskLevel);
  assert.equal(saved.time, result.timestamp);
});

test("a token in the path is not saved", () => {
  const saved = toHistoryEntry(check("https://shop.example/reset-password/abc123"), "page");
  assert.equal(saved.site, "https://shop.example");
  assert.equal(JSON.stringify(saved).includes("abc123"), false);
});

test("a check without warnings is saved without a risk level", () => {
  assert.equal(toHistoryEntry(check("https://example.com/"), "address").risk, null);
});

test("newest check goes on top", () => {
  const history = addToHistory([entry("https://a.example")], entry("https://b.example"));
  assert.deepEqual(history.map(item => item.site), ["https://b.example", "https://a.example"]);
});

test("checking the same site again only moves it up", () => {
  const history = addToHistory(
    [entry("https://a.example"), entry("https://b.example")],
    entry("https://b.example", "page", "HIGH", "2026-12-17T11:00:00.000Z"),
  );

  assert.equal(history.length, 2);
  assert.equal(history[0].site, "https://b.example");
  assert.equal(history[0].risk, "HIGH");
});

const later = "2026-12-20T12:00:00.000Z";

test("an address check does not replace a full page check", () => {
  const page = entry("https://a.example", "page", "HIGH");
  const history = addToHistory([page], entry("https://a.example", "address", null, later));
  assert.deepEqual(history, [{ ...page, time: later }]);
});

test("the worse result of a site stays when another page has no warnings", () => {
  const history = addToHistory(
    [entry("https://a.example", "page", "HIGH")],
    entry("https://a.example", "page", null, later),
  );
  assert.deepEqual(history, [entry("https://a.example", "page", "HIGH", later)]);
});

test("a worse result replaces a better one", () => {
  const history = addToHistory(
    [entry("https://a.example", "page", "LOW")],
    entry("https://a.example", "page", "MEDIUM", later),
  );
  assert.deepEqual(history, [entry("https://a.example", "page", "MEDIUM", later)]);
});

test("a worse address check replaces a better page check", () => {
  const history = addToHistory(
    [entry("https://a.example", "page", null)],
    entry("https://a.example", "address", "MEDIUM", later),
  );
  assert.deepEqual(history, [entry("https://a.example", "address", "MEDIUM", later)]);
});

test("the same result from a page check replaces an address check", () => {
  const history = addToHistory(
    [entry("https://a.example", "address", "LOW")],
    entry("https://a.example", "page", "LOW", later),
  );
  assert.deepEqual(history, [entry("https://a.example", "page", "LOW", later)]);
});

test("an older site moves to the top when checked again", () => {
  const history = addToHistory(
    [entry("https://b.example"), entry("https://a.example", "page", "HIGH")],
    entry("https://a.example", "page", null, later),
  );
  assert.deepEqual(history.map(item => item.site), ["https://a.example", "https://b.example"]);
  assert.equal(history[0].risk, "HIGH");
});

test("a full page check replaces an address check", () => {
  const history = addToHistory(
    [entry("https://a.example", "address", null)],
    entry("https://a.example", "page", "HIGH"),
  );
  assert.deepEqual(history, [entry("https://a.example", "page", "HIGH")]);
});

test("history never grows past the limit", () => {
  let history = [];
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
    history = addToHistory(history, entry(`https://site${i}.example`));
  }

  assert.equal(history.length, HISTORY_LIMIT);
  assert.equal(history[0].site, `https://site${HISTORY_LIMIT + 4}.example`);
});

test("broken saved data is skipped", () => {
  assert.deepEqual(readHistory(undefined), []);
  assert.deepEqual(readHistory("text"), []);
  assert.deepEqual(
    readHistory([
      entry("https://ok.example"),
      { site: "https://bad.example", risk: "UNKNOWN", time: "x", checked: "page" },
      { site: "https://bad.example", risk: null, time: "x", checked: "other" },
      { url: "https://old.example/", risk: null, time: "x" },
      null,
    ]),
    [entry("https://ok.example")],
  );
});
