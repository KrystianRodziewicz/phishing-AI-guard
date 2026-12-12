import test from "node:test";
import assert from "node:assert/strict";
import { getAddressView } from "../lib/address-parts.ts";
import { analyzeUrlResult } from "../../detection-ml/rules-ts/url-analysis-result.ts";

function view(address) {
  const result = analyzeUrlResult(address);
  assert.equal(result.ok, true);
  return getAddressView(result);
}

// Marked parts are written in square brackets, so tests are easy to read.
function text(address) {
  return view(address)
    .parts.map(part => (part.risk ? `[${part.text}]` : part.text))
    .join("");
}

const examples = [
  ["https://demobank.example/login", "demobank.example"],
  ["https://demobank-verify.example.test", "[demobank]-verify.example.test"],
  ["https://login-demobank.example", "login-[demobank].example"],
  ["https://demobnak.example", "[demobnak].example"],
  ["http://shop.example", "[http://]shop.example"],
  ["http://demobnak.example", "[http://][demobnak].example"],
  ["https://127.0.0.1:8000/login", "[127.0.0.1:8000]"],
  ["https://shop.example:8443", "shop.example:8443"],
];

for (const [address, expected] of examples) {
  test("Address parts: " + address, () => {
    assert.equal(text(address), expected);
  });
}

test("The path is separate and has no query or fragment", () => {
  const { path } = view("https://shop.example/reset?token=secret#top");
  assert.equal(path, "/reset");
});

test("An empty path is not shown", () => {
  assert.equal(view("https://shop.example").path, "");
});

test("The marked part keeps the risk level of its warning", () => {
  const { parts } = view("http://demobnak.example");
  assert.deepEqual(
    parts.map(part => part.risk),
    ["LOW", "MEDIUM", null]
  );
});

test("Login data from the address is not shown", () => {
  const result = view("https://user:secret@shop.example/a");
  assert.equal(JSON.stringify(result).includes("secret"), false);
});
