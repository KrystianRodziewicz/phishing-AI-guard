import type {
  AnalysisWarning,
  PageAnalysisInput
} from "../../docs/analysis-contract.ts";

export type FormSnapshot = PageAnalysisInput["forms"][number];

/**
 * Uruchamiana na stronie, np. przez browser.scripting.executeScript.
 * Chrome kopiuje do strony tylko tę funkcję, więc nie może używać
 * niczego spoza niej.
 * Czyta wyłącznie strukturę formularzy. Nigdy nie czyta wartości pól.
 */
export function collectFormsInPage(): FormSnapshot[] {
  return Array.from(document.forms, form => ({
    hasPasswordField:
      form.querySelector('input[type="password"]') !== null,
    action: form.getAttribute("action"),
    method: (form.getAttribute("method") ?? "").trim()
  }));
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();

  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "::1" ||
    /^127(?:\.\d{1,3}){3}$/.test(host)
  );
}

function isSameSite(a: string, b: string): boolean {
  return a === b || a.endsWith("." + b) || b.endsWith("." + a);
}

// Bez danych logowania, parametrów i fragmentu, bo tam bywają tokeny.
function safeAddress(url: URL): string {
  return url.protocol + "//" + url.host + url.pathname;
}

function formMethod(raw: string): "GET" | "POST" | "DIALOG" {
  const method = raw.trim().toUpperCase();
  if (method === "POST" || method === "DIALOG") return method;
  // Brak albo nieznana metoda oznacza w HTML metodę GET.
  return "GET";
}

/**
 * Sprawdza formularze z polem hasła.
 * Wynik to ostrzeżenia w formacie wspólnego kontraktu.
 * Ostrzeżenia nie potwierdzają phishingu.
 */
export function analyzeForms(
  pageUrl: string,
  forms: readonly FormSnapshot[]
): AnalysisWarning[] {
  let page: URL;

  try {
    page = new URL(pageUrl);
  } catch {
    return [];
  }

  const warnings: AnalysisWarning[] = [];

  forms.forEach((form, formIndex) => {
    if (!form.hasPasswordField) return;

    const method = formMethod(form.method);
    const rawAction = form.action?.trim() || page.href;
    const details = { formIndex, method };

    // Formularz bez method i bez action zwykle wysyła JavaScript.
    // Nie wiemy wtedy, jak idzie hasło, więc nie ostrzegamy o GET.
    const handledByScript =
      form.method.trim() === "" && !form.action?.trim();

    let action: URL | null = null;
    try {
      action = new URL(rawAction, page.href);
    } catch {
      action = null;
    }

    if (page.protocol === "http:" && !isLocalHost(page.hostname)) {
      warnings.push({
        code: "password_on_http_page",
        category: "form",
        severity: "HIGH",
        title: "Hasło na stronie bez szyfrowania",
        explanation:
          "Strona z polem hasła działa po HTTP. " +
          "Wpisane hasło może przechwycić ktoś w tej samej sieci.",
        evidence: safeAddress(page),
        details
      });
    }

    if (action) {
      if (action.protocol === "http:" && !isLocalHost(action.hostname)) {
        warnings.push({
          code: "password_sent_over_http",
          category: "form",
          severity: "HIGH",
          title: "Hasło wysyłane bez szyfrowania",
          explanation:
            "Formularz wysyła dane po HTTP, więc hasło " +
            "przechodzi przez sieć jawnym tekstem.",
          evidence: safeAddress(action),
          details
        });
      }

      if (
        (action.protocol === "http:" || action.protocol === "https:") &&
        !isSameSite(action.hostname, page.hostname)
      ) {
        warnings.push({
          code: "password_sent_to_other_site",
          category: "form",
          severity: "MEDIUM",
          title: "Hasło wysyłane na inną domenę",
          explanation:
            "Formularz wysyła dane na " + action.hostname +
            ", a strona to " + page.hostname + ". " +
            "Tak działają też niektóre poprawne logowania, " +
            "ale strony phishingowe często zbierają hasła na obcym serwerze.",
          evidence: safeAddress(action),
          details
        });
      }
    }

    if (method === "GET" && !handledByScript) {
      warnings.push({
        code: "password_sent_via_get",
        category: "form",
        severity: "HIGH",
        title: "Hasło wysyłane w adresie",
        explanation:
          "Formularz używa metody GET, więc hasło trafi do adresu, " +
          "historii przeglądarki i logów serwera.",
        evidence: safeAddress(page),
        details
      });
    }
  });

  return warnings;
}
