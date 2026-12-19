import type { AnalysisSuccess, RiskLevel } from '../../docs/analysis-contract.ts';

/**
 * What a check looked at:
 * - page: the address plus forms and hidden text of the open tab,
 * - address: only the address (typed by hand, or the page could not be read).
 */
export type CheckedPart = 'page' | 'address';

/**
 * One past check. We keep only the site (protocol and host), the result and
 * the time. No path, because tokens can be there (e.g. /reset/abc123), and
 * nothing from the page itself.
 */
export interface HistoryEntry {
  /** Protocol and host only, e.g. "https://demobank.example". */
  site: string;
  /** null means the check found no warnings. */
  risk: RiskLevel | null;
  /** ISO time of the check. */
  time: string;
  checked: CheckedPart;
}

/** Only the last checks are kept, older ones fall off. */
export const HISTORY_LIMIT = 20;

const riskLevels: readonly string[] = ['LOW', 'MEDIUM', 'HIGH'];
const checkedParts: readonly string[] = ['page', 'address'];

export function toHistoryEntry(
  result: AnalysisSuccess,
  checked: CheckedPart,
): HistoryEntry {
  return {
    site: new URL(result.url).origin,
    risk: result.warnings.length > 0 ? result.riskLevel : null,
    time: result.timestamp,
    checked,
  };
}

/**
 * Puts the new check on top. The same site is kept once, so checking it
 * again only moves it up. A check of the address alone knows less than
 * a full page check, so it never replaces one.
 */
export function addToHistory(
  history: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = HISTORY_LIMIT,
): HistoryEntry[] {
  const old = history.find((item) => item.site === entry.site);
  if (old?.checked === 'page' && entry.checked === 'address') {
    return [...history];
  }

  const others = history.filter((item) => item.site !== entry.site);
  return [entry, ...others].slice(0, limit);
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;

  return (
    typeof entry.site === 'string' &&
    typeof entry.time === 'string' &&
    typeof entry.checked === 'string' &&
    checkedParts.includes(entry.checked) &&
    (entry.risk === null ||
      (typeof entry.risk === 'string' && riskLevels.includes(entry.risk)))
  );
}

/** Reads saved data safely. Anything broken or unknown is skipped. */
export function readHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isHistoryEntry).slice(0, HISTORY_LIMIT);
}
