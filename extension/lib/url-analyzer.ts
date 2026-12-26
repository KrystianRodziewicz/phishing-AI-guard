import { matchAsciiLookalike } from "../../detection-ml/rules-ts/ascii-lookalikes.ts";
import type { CharacterReplacement } from "../../detection-ml/rules-ts/ascii-lookalikes.ts";
import { BRANDS } from "./brands.ts";

export type TypoKind =
  | "substitution"
  | "transposition"
  | "deletion"
  | "insertion";

export interface Signal {
  code:
    | "http_address"
    | "ip_address_host"
    | "userinfo_in_url"
    | "brand_name_outside_official_domain"
    | "brand_typo_candidate";
  message: string;
  brand?: string;
  matched_token?: string;
  typo_type?: TypoKind;
  ascii_replacements?: CharacterReplacement[];
}

export interface AnalysisResult {
  status: "invalid_input" | "signals_found" | "no_signals_found";
  hostname: string | null;
  signals: Signal[];
  message?: string;
  note: string;
}

const NOTE =
  "This is only a first check of the address. " +
  "Signals do not prove phishing. " +
  "No signals does not mean the page is safe.";

export function typoKind(
  candidate: string,
  original: string
): TypoKind | null {
  if (candidate === original) return null;

  if (candidate.length === original.length) {
    const positions: number[] = [];

    for (let i = 0; i < original.length; i++) {
      if (candidate[i] !== original[i]) positions.push(i);
    }

    if (positions.length === 1) return "substitution";

    if (positions.length === 2) {
      const [a, b] = positions;

      if (a === undefined || b === undefined) {
        return null;
      }

      if (
        b === a + 1 &&
        candidate[a] === original[b] &&
        candidate[b] === original[a]
      ) {
        return "transposition";
      }
    }
  }

  if (candidate.length === original.length - 1) {
    for (let i = 0; i < original.length; i++) {
      if (original.slice(0, i) + original.slice(i + 1) === candidate) {
        return "deletion";
      }
    }
  }

  if (candidate.length === original.length + 1) {
    for (let i = 0; i < candidate.length; i++) {
      if (candidate.slice(0, i) + candidate.slice(i + 1) === original) {
        return "insertion";
      }
    }
  }

  return null;
}

function analyzeBrand(host: string): Signal[] {
  const signals: Signal[] = [];
  const tokens = host.split(/[.-]/).filter(Boolean);
  // Punycode is not an ordinary ASCII label; do not digit-normalize its pieces.
  const asciiTokens = new Set(
    host.split(".")
      .filter(label => !label.startsWith("xn--"))
      .flatMap(label => label.split("-"))
  );

  for (const brand of BRANDS) {
    const official = brand.officialDomains.some(
      domain => host === domain || host.endsWith("." + domain)
    );

    // We skip only the brand rules. Other rules still run.
    if (official) continue;

    if (brand.token.length >= 6 && host.includes(brand.token)) {
      signals.push({
        code: "brand_name_outside_official_domain",
        brand: brand.name,
        message:
          "The address contains the name " + brand.name +
          " but is not on our list of its domains."
      });
      continue;
    }

    // This compares parts of the host. It does not find the main domain.
    for (const token of tokens) {
      const lookalike = asciiTokens.has(token)
        ? matchAsciiLookalike(token, brand.token)
        : null;
      if (lookalike) {
        signals.push({
          code: "brand_typo_candidate",
          brand: brand.name,
          matched_token: token,
          ascii_replacements: lookalike.replacements,
          message:
            "Part of the address resembles " + brand.name +
            " using digits instead of letters. Check the real domain."
        });
        break;
      }

      const kind = typoKind(token, brand.token);
      if (kind === null) continue;

      signals.push({
        code: "brand_typo_candidate",
        brand: brand.name,
        matched_token: token,
        typo_type: kind,
        message:
          "Part of the address looks like " + brand.name +
          " with a typo. Check it carefully."
      });
      break;
    }
  }

  return signals;
}

function invalid(message: string): AnalysisResult {
  return {
    status: "invalid_input",
    hostname: null,
    signals: [],
    message,
    note: NOTE
  };
}

export function analyzeUrl(input: unknown): AnalysisResult {
  // We also check the input at runtime.
  // TypeScript alone does not replace this check.
  if (typeof input !== "string") {
    return invalid("The address must be text.");
  }

  const text = input.trim();

  if (!text) return invalid("No address given.");

  if (/[\s\u0000-\u001f\u007f\\]/u.test(text)) {
    return invalid("The address contains spaces or characters that are not allowed.");
  }

  let url: URL;

  try {
    const address = text.includes("://") ? text : "https://" + text;
    url = new URL(address);
  } catch {
    return invalid("Could not read the address.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return invalid("We only support HTTP and HTTPS addresses.");
  }

  // URL normalizes the address much like the browser does.
  let host = url.hostname.toLowerCase();

  // For IPv6 we remove the brackets from the displayed host.
  if (host.startsWith("[") && host.endsWith("]")) {
    host = host.slice(1, -1);
  }

  if (host.endsWith(".")) host = host.slice(0, -1);

  const isIp =
    host.includes(":") ||
    /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);

  if (!isIp) {
    const valid =
      host.length > 0 &&
      host.length <= 253 &&
      host.split(".").every(label =>
        /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)
      );

    if (!valid) return invalid("The host name is not valid.");
  }

  const signals: Signal[] = isIp ? [] : analyzeBrand(host);

  if (isIp) {
    signals.push({
      code: "ip_address_host",
      message:
        "The address uses an IP number instead of a domain. " +
        "It can also be a normal local service."
    });
  }

  if (url.protocol === "http:") {
    signals.push({
      code: "http_address",
      message: "The address uses HTTP instead of HTTPS."
    });
  }

  if (url.username || url.password) {
    signals.push({
      code: "userinfo_in_url",
      message:
        "The address has some text before the @ sign. " +
        "Check the real host."
    });
  }

  return {
    status: signals.length ? "signals_found" : "no_signals_found",
    hostname: host,
    signals,
    note: NOTE
  };
}
