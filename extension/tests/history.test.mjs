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

function entry(url, time = "2026-12-17T10:00:00.000Z") {
  return { url, risk: null, time };
}

test("history keeps only the cleaned address, risk and time", () => {
  const result = check("http://user:secret@demobank.example/login?token=abc#code");
  const saved = toHistoryEntry(result);

  assert.deepEqual(Object.keys(saved).sort(), ["risk", "time", "url"]);
  assert.equal(saved.url, "http://demobank.example/login");
  assert.equal(saved.risk, result.riskLevel);
  assert.equal(saved.time, result.timestamp);
});

test("a check without warnings is saved without a risk level", () => {
  assert.equal(toHistoryEntry(check("https://example.com/")).risk, null);
});

test("newest check goes on top", () => {
  const history = addToHistory([entry("https://a.example/")], entry("https://b.example/"));
  assert.deepEqual(history.map(item => item.url), ["https://b.example/", "https://a.example/"]);
});

test("checking the same address again only moves it up", () => {
  const history = addToHistory(
    [entry("https://a.example/"), entry("https://b.example/")],
    entry("https://b.example/", "2026-12-17T11:00:00.000Z"),
  );

  assert.equal(history.length, 2);
  assert.equal(history[0].url, "https://b.example/");
  assert.equal(history[0].time, "2026-12-17T11:00:00.000Z");
});

test("history never grows past the limit", () => {
  let history = [];
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
    history = addToHistory(history, entry(`https://site${i}.example/`));
  }

  assert.equal(history.length, HISTORY_LIMIT);
  assert.equal(history[0].url, `https://site${HISTORY_LIMIT + 4}.example/`);
});

test("broken saved data is skipped", () => {
  assert.deepEqual(readHistory(undefined), []);
  assert.deepEqual(readHistory("text"), []);
  assert.deepEqual(
    readHistory([
      entry("https://ok.example/"),
      { url: "https://bad.example/", risk: "UNKNOWN", time: "x" },
      { url: 5, risk: null, time: "x" },
      null,
    ]),
    [entry("https://ok.example/")],
  );
});
