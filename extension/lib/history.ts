import type { AnalysisSuccess, RiskLevel } from '../../docs/analysis-contract.ts';

/**
 * One past check. We keep only the cleaned address (no login, no ?query,
 * no #hash), the result and the time. Nothing from the page itself.
 */
export interface HistoryEntry {
  url: string;
  /** null means the check found no warnings. */
  risk: RiskLevel | null;
  /** ISO time of the check. */
  time: string;
}

/** Only the last checks are kept, older ones fall off. */
export const HISTORY_LIMIT = 20;

const riskLevels: readonly string[] = ['LOW', 'MEDIUM', 'HIGH'];

export function toHistoryEntry(result: AnalysisSuccess): HistoryEntry {
  return {
    url: result.url,
    risk: result.warnings.length > 0 ? result.riskLevel : null,
    time: result.timestamp,
  };
}

/**
 * Puts the new check on top. The same address is kept once, so checking a
 * page again only moves it up.
 */
export function addToHistory(
  history: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = HISTORY_LIMIT,
): HistoryEntry[] {
  const others = history.filter((old) => old.url !== entry.url);
  return [entry, ...others].slice(0, limit);
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;

  return (
    typeof entry.url === 'string' &&
    typeof entry.time === 'string' &&
    (entry.risk === null ||
      (typeof entry.risk === 'string' && riskLevels.includes(entry.risk)))
  );
}

/** Reads saved data safely. Anything broken or unknown is skipped. */
export function readHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isHistoryEntry).slice(0, HISTORY_LIMIT);
}
