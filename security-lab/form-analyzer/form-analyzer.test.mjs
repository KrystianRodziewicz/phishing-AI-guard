import test from "node:test";
import assert from "node:assert/strict";
import { analyzeForms } from "./form-analyzer.ts";

const login = (action, method = "POST") => ({
  hasPasswordField: true,
  action,
  method
});

const codes = warnings => warnings.map(item => item.code).sort();

test("Bezpieczne logowanie nie daje ostrzeżeń (strona 01)", () => {
  const warnings = analyzeForms(
    "https://demobank.example/login",
    [login("/login")]
  );

  assert.deepEqual(warnings, []);
});

test("Formularz phishingowy daje trzy ostrzeżenia (strona 02)", () => {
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

test("Formularz bez pola hasła jest pomijany", () => {
  const warnings = analyzeForms("http://shop.example/", [
    { hasPasswordField: false, action: "http://other.example/", method: "" }
  ]);

  assert.deepEqual(warnings, []);
});

test("Hasło na stronie HTTP", () => {
  const warnings = analyzeForms(
    "http://demobank.example/login",
    [login("/login")]
  );

  assert.deepEqual(codes(warnings), [
    "password_on_http_page",
    "password_sent_over_http"
  ]);
});

test("Adresy lokalne nie dostają ostrzeżeń o HTTP", () => {
  for (const page of [
    "http://localhost:3000/login",
    "http://127.0.0.1/login",
    "http://[::1]:8000/login",
    "http://app.localhost/login"
  ]) {
    assert.deepEqual(analyzeForms(page, [login("/login")]), [], page);
  }
});

test("Logowanie przez subdomenę tej samej strony jest w porządku", () => {
  const warnings = analyzeForms(
    "https://demobank.example/",
    [login("https://auth.demobank.example/session")]
  );

  assert.deepEqual(warnings, []);
});

test("Brak metody oznacza GET", () => {
  for (const method of ["", "get", "nieznana"]) {
    const warnings = analyzeForms(
      "https://demobank.example/",
      [login("/login", method)]
    );

    assert.deepEqual(codes(warnings), ["password_sent_via_get"], method);
  }
});

test("Formularz bez method i action nie ostrzega o GET", () => {
  for (const action of [null, "", "   "]) {
    assert.deepEqual(
      analyzeForms("https://demobank.example/login", [login(action, "")]),
      []
    );
  }
});

test("Jawna metoda GET bez action nadal ostrzega", () => {
  const warnings = analyzeForms(
    "https://demobank.example/login",
    [login(null, "get")]
  );

  assert.deepEqual(codes(warnings), ["password_sent_via_get"]);
});

test("Formularz bez method i action na stronie HTTP nadal ostrzega", () => {
  const warnings = analyzeForms(
    "http://demobank.example/login",
    [login(null, "")]
  );

  assert.deepEqual(codes(warnings), [
    "password_on_http_page",
    "password_sent_over_http"
  ]);
});

test("Metoda post małymi literami jest rozpoznana", () => {
  assert.deepEqual(
    analyzeForms("https://demobank.example/", [login("/login", "post")]),
    []
  );
});

test("Brak action wysyła na adres strony", () => {
  for (const action of [null, "", "   "]) {
    assert.deepEqual(
      analyzeForms("https://demobank.example/login", [login(action)]),
      []
    );
  }
});

test("Ostrzeżenia mają format kontraktu", () => {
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

test("Dowody nie zawierają tokenów ani danych logowania", () => {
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

test("Numer formularza wskazuje właściwy formularz", () => {
  const warnings = analyzeForms("https://demobank.example/", [
    login("/ok"),
    { hasPasswordField: false, action: null, method: "" },
    login("/search", "GET")
  ]);

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].details.formIndex, 2);
});

test("Zły adres strony albo action nie wywraca analizy", () => {
  assert.deepEqual(analyzeForms("to nie jest adres", [login("/x")]), []);

  const warnings = analyzeForms(
    "https://demobank.example/",
    [login("http://[", "GET")]
  );

  assert.deepEqual(codes(warnings), ["password_sent_via_get"]);
});
