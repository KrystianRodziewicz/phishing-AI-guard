import { browser } from 'wxt/browser';
import {
  analyzeForms,
  collectFormsInPage,
} from '../../security-lab/form-analyzer/form-analyzer.ts';
import {
  analyzeHiddenTexts,
  collectHiddenTextsInPage,
} from '../../security-lab/prompt-injection/prompt-injection.ts';
import type {
  AnalysisSuccess,
  AnalysisWarning,
  RiskLevel,
} from '../../docs/analysis-contract.ts';

const severityRank: Record<RiskLevel, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
};

/** The highest severity among the warnings, or LOW if there are none. */
export function highestRisk(warnings: readonly AnalysisWarning[]): RiskLevel {
  let risk: RiskLevel = 'LOW';

  for (const warning of warnings) {
    if (severityRank[warning.severity] > severityRank[risk]) {
      risk = warning.severity;
    }
  }

  return risk;
}

/** Adds page warnings to the URL result and recalculates the risk level. */
export function mergeWarnings(
  result: AnalysisSuccess,
  pageWarnings: readonly AnalysisWarning[],
): AnalysisSuccess {
  const warnings = [...result.warnings, ...pageWarnings];

  return { ...result, warnings, riskLevel: highestRisk(warnings) };
}

/**
 * Looks inside the page on the given tab: password forms and hidden text
 * aimed at AI assistants. Uses Krystian's detectors from security-lab.
 * Reads only the form structure (never field values) and hidden text.
 */
export async function getPageWarnings(
  tabId: number,
  pageUrl: string,
): Promise<AnalysisWarning[]> {
  const [forms] = await browser.scripting.executeScript({
    target: { tabId },
    func: collectFormsInPage,
  });

  const [hidden] = await browser.scripting.executeScript({
    target: { tabId },
    func: collectHiddenTextsInPage,
  });

  return [
    ...analyzeForms(pageUrl, forms?.result ?? []),
    ...analyzeHiddenTexts(hidden?.result ?? []),
  ];
}
