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

// No warnings < LOW < MEDIUM < HIGH.
function riskRank(risk: RiskLevel | null): number {
  return risk === null ? 0 : riskLevels.indexOf(risk) + 1;
}

/**
 * Joins two checks of the same site. One page of a site can be fine and
 * another one dangerous, so the worse result stays. With the same result
 * a full page check wins, because a check of the address alone knows less.
 * The time is always the newest one.
 */
function keepWorse(old: HistoryEntry, entry: HistoryEntry): HistoryEntry {
  const oldRank = riskRank(old.risk);
  const newRank = riskRank(entry.risk);

  const oldWins =
    oldRank > newRank ||
    (oldRank === newRank && old.checked === 'page' && entry.checked === 'address');

  return oldWins ? { ...old, time: entry.time } : entry;
}

/**
 * Puts the new check on top. The same site is kept once, with the worse
 * of its results (see keepWorse).
 */
export function addToHistory(
  history: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = HISTORY_LIMIT,
): HistoryEntry[] {
  const old = history.find((item) => item.site === entry.site);
  const top = old ? keepWorse(old, entry) : entry;

  const others = history.filter((item) => item.site !== entry.site);
  return [top, ...others].slice(0, limit);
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
