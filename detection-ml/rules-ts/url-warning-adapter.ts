import { analyzeUrl } from "../../extension/lib/url-analyzer.ts";
import type { Signal } from "../../extension/lib/url-analyzer.ts";
import type { AnalysisWarning } from "../../docs/analysis-contract.ts";

type WarningDefinition = Pick<
  AnalysisWarning,
  "category" | "severity" | "title"
>;

// First severity levels, to be agreed with the team.
// They do not mean the probability of phishing.
const definitions: Record<Signal["code"], WarningDefinition> = {
  http_address: {
    category: "domain",
    severity: "LOW",
    title: "The address uses HTTP"
  },
  ip_address_host: {
    category: "domain",
    severity: "LOW",
    title: "IP address instead of a domain"
  },
  userinfo_in_url: {
    category: "domain",
    severity: "MEDIUM",
    title: "Text before the @ sign"
  },
  brand_name_outside_official_domain: {
    category: "brand_mismatch",
    severity: "MEDIUM",
    title: "Brand name in a foreign domain"
  },
  brand_typo_candidate: {
    category: "brand_mismatch",
    severity: "MEDIUM",
    title: "Possible typo in a brand name"
  }
};

function toWarning(
signal: Signal, hostname: string | null, index: number,
): AnalysisWarning {
  const definition = definitions[signal.code];

  if (!definition) {
    throw new Error(
      `No mapping for signal: ${signal.code}`
    );
  }

  const details: NonNullable<AnalysisWarning["details"]> = {};

  if (hostname) details.hostname = hostname;
  if (signal.brand) details.brand = signal.brand;
  if (signal.matched_token) {
    details.matchedToken = signal.matched_token;
  }
  if (signal.typo_type) {
    details.typoType = signal.typo_type;
  }
  if (signal.ascii_replacements) {
    details.matchMethod = "ascii_lookalike";
    details.replacements = JSON.stringify(signal.ascii_replacements);
  }

  return {
    code: signal.code,
    ...definition,
    explanation: signal.message,
    ...(hostname ? { evidence: hostname } : {}),
    details
  };
}

export function analyzeUrlWarnings(input: unknown) {
  const result = analyzeUrl(input);

  const warnings: AnalysisWarning[] =
    result.status === "invalid_input"
      ? []
      : result.signals.map((signal, index) =>
          toWarning(signal, result.hostname, index)
        );

  return {
    ...result,
    warnings
  };
}
