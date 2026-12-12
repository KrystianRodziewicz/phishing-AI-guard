import type {
  AnalysisWarning,
  PageAnalysisInput
} from "../../docs/analysis-contract.ts";

export type FormSnapshot = PageAnalysisInput["forms"][number];

/**
 * Runs inside the web page, e.g. through browser.scripting.executeScript.
 * Chrome copies only this function into the page, so it must not use
 * anything from outside it.
 * Reads only the structure of forms. It never reads field values.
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

// No login data, query or fragment, because tokens can be there.
function safeAddress(url: URL): string {
  return url.protocol + "//" + url.host + url.pathname;
}

function formMethod(raw: string): "GET" | "POST" | "DIALOG" {
  const method = raw.trim().toUpperCase();
  if (method === "POST" || method === "DIALOG") return method;
  // In HTML a missing or unknown method means GET.
  return "GET";
}

/**
 * Checks forms that have a password field.
 * Returns warnings in the shared contract format.
 * Warnings do not prove phishing.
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

    // A form without method and action is usually sent by JavaScript.
    // We can't tell how the password is sent, so we don't warn about GET.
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
        title: "Password on a page without encryption",
        explanation:
          "This page has a password field but uses HTTP. " +
          "Someone in the same network can steal the password.",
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
          title: "Password sent without encryption",
          explanation:
            "The form sends data over HTTP, so the password " +
            "goes through the network as plain text.",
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
          title: "Password sent to another domain",
          explanation:
            "The form sends data to " + action.hostname +
            ", but the page is " + page.hostname + ". " +
            "Some normal logins work this way too, " +
            "but phishing pages often collect passwords on another server.",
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
        title: "Password sent in the address",
        explanation:
          "The form uses the GET method, so the password ends up in the address, " +
          "the browser history and the server logs.",
        evidence: safeAddress(page),
        details
      });
    }
  });

  return warnings;
}
