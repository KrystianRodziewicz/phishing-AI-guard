import test from "node:test";
import assert from "node:assert/strict";
import { analyzeForms } from "./form-analyzer.ts";

const login = (action, method = "POST") => ({
  hasPasswordField: true,
  action,
  method
});

const codes = warnings => warnings.map(item => item.code).sort();

test("A safe login gives no warnings (page 01)", () => {
  const warnings = analyzeForms(
    "https://demobank.example/login",
    [login("/login")]
  );

  assert.deepEqual(warnings, []);
});

test("The phishing form gives three warnings (page 02)", () => {
  const warnings = analyzeForms(
    "https://demobank-verify.example.test/",
    [login("http://collector.example.test/steal", "GET")]
  );

  assert.deepEqual(codes(warnings), [
    "password_sent_over_http",
    "password_sent_to_other_site",
    "password_sent_via_get"
  ]);
});

test("A form without a password field is skipped", () => {
  const warnings = analyzeForms("http://shop.example/", [
    { hasPasswordField: false, action: "http://other.example/", method: "" }
  ]);

  assert.deepEqual(warnings, []);
});

test("Password on an HTTP page", () => {
  const warnings = analyzeForms(
    "http://demobank.example/login",
    [login("/login")]
  );

  assert.deepEqual(codes(warnings), [
    "password_on_http_page",
    "password_sent_over_http"
  ]);
});

test("Local addresses get no HTTP warnings", () => {
  for (const page of [
    "http://localhost:3000/login",
    "http://127.0.0.1/login",
    "http://[::1]:8000/login",
    "http://app.localhost/login"
  ]) {
    assert.deepEqual(analyzeForms(page, [login("/login")]), [], page);
  }
});

test("Login through a subdomain of the same site is fine", () => {
  const warnings = analyzeForms(
    "https://demobank.example/",
    [login("https://auth.demobank.example/session")]
  );

  assert.deepEqual(warnings, []);
});

test("A missing method means GET", () => {
  for (const method of ["", "get", "unknown"]) {
    const warnings = analyzeForms(
      "https://demobank.example/",
      [login("/login", method)]
    );

    assert.deepEqual(codes(warnings), ["password_sent_via_get"], method);
  }
});

test("A form without method and action gives no GET warning", () => {
  for (const action of [null, "", "   "]) {
    assert.deepEqual(
      analyzeForms("https://demobank.example/login", [login(action, "")]),
      []
    );
  }
});

test("An explicit GET method without action still warns", () => {
  const warnings = analyzeForms(
    "https://demobank.example/login",
    [login(null, "get")]
  );

  assert.deepEqual(codes(warnings), ["password_sent_via_get"]);
});

test("A form without method and action on an HTTP page still warns", () => {
  const warnings = analyzeForms(
    "http://demobank.example/login",
    [login(null, "")]
  );

  assert.deepEqual(codes(warnings), [
    "password_on_http_page",
    "password_sent_over_http"
  ]);
});

test("The post method in lower case is recognized", () => {
  assert.deepEqual(
    analyzeForms("https://demobank.example/", [login("/login", "post")]),
    []
  );
});

test("A missing action sends to the page address", () => {
  for (const action of [null, "", "   "]) {
    assert.deepEqual(
      analyzeForms("https://demobank.example/login", [login(action)]),
      []
    );
  }
});

test("Warnings follow the contract format", () => {
  const [warning] = analyzeForms(
    "https://demobank.example/",
    [login("https://collector.example.test/x")]
  );

  assert.ok(warning);
  assert.equal(warning.code, "password_sent_to_other_site");
  assert.equal(warning.category, "form");
  assert.equal(warning.severity, "MEDIUM");
  assert.ok(warning.title);
  assert.ok(warning.explanation);
  assert.deepEqual(warning.details, { formIndex: 0, method: "POST" });
});

test("Evidence has no tokens or login data", () => {
  const warnings = analyzeForms(
    "http://user:pass@demobank.example/login?session=pageSecret#frag",
    [
      login(
        "http://u:p@collector.example.test/steal?token=actionSecret#x",
        "GET"
      )
    ]
  );

  assert.ok(warnings.length > 0);

  const serialized = JSON.stringify(warnings);
  for (const secret of ["pageSecret", "actionSecret", "pass@", "u:p@", "#frag"]) {
    assert.equal(serialized.includes(secret), false, secret);
  }
});

test("The form index points to the right form", () => {
  const warnings = analyzeForms("https://demobank.example/", [
    login("/ok"),
    { hasPasswordField: false, action: null, method: "" },
    login("/search", "GET")
  ]);

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].details.formIndex, 2);
});

test("A bad page address or action does not break the analysis", () => {
  assert.deepEqual(analyzeForms("this is not an address", [login("/x")]), []);

  const warnings = analyzeForms(
    "https://demobank.example/",
    [login("http://[", "GET")]
  );

  assert.deepEqual(codes(warnings), ["password_sent_via_get"]);
});
