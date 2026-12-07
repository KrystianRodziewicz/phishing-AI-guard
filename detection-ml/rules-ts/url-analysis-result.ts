import { analyzeUrlWarnings } from "./url-warning-adapter.ts";
import type {
  AnalysisResult,
  RiskLevel
} from "../../docs/analysis-contract.ts";

const severityRank: Record<RiskLevel, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2
};

// LOW przy braku ostrzeżeń nie potwierdza bezpieczeństwa.
export function analyzeUrlResult(input: unknown): AnalysisResult {
  const result = analyzeUrlWarnings(input);

  if (
    result.status === "invalid_input" ||
    typeof input !== "string"
  ) {
    return {
      ok: false,
      error: result.message ?? "Niepoprawny adres"
    };
  }

  const text = input.trim();
  let normalizedUrl: URL;

  try {
    normalizedUrl = new URL(
      text.includes("://") ? text : "https://" + text
    );
  } catch {
    return {
      ok: false,
      error: "Nie udało się odczytać adresu"
    };
  }

  normalizedUrl.username = "";
  normalizedUrl.password = "";
  normalizedUrl.search = "";
  normalizedUrl.hash = "";

  let riskLevel: RiskLevel = "LOW";

  for (const warning of result.warnings) {
    if (
      severityRank[warning.severity] >
      severityRank[riskLevel]
    ) {
      riskLevel = warning.severity;
    }
  }

  return {
    ok: true,
    url: normalizedUrl.href,
    timestamp: new Date().toISOString(),
    riskLevel,
    source: "rules",
    warnings: result.warnings
  };
}
