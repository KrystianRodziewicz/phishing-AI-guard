import { browser } from 'wxt/browser';
import type { AnalysisSuccess } from '../../docs/analysis-contract.ts';
import {
  addToHistory,
  readHistory,
  toHistoryEntry,
  type CheckedPart,
  type HistoryEntry,
} from './history';

// Saved only in this browser (storage.local). Never sent anywhere.
const key = 'checkHistory';

export async function loadHistory(): Promise<HistoryEntry[]> {
  const saved = await browser.storage.local.get(key);
  return readHistory(saved[key]);
}

// Saves and clears run one after another, so two checks that end at the same
// time can't overwrite each other.
let lastChange: Promise<unknown> = Promise.resolve();

function inOrder<T>(change: () => Promise<T>): Promise<T> {
  const next = lastChange.then(change, change);
  lastChange = next.catch(() => {});
  return next;
}

/** Saves the check and returns the new history. */
export function saveCheck(
  result: AnalysisSuccess,
  checked: CheckedPart,
): Promise<HistoryEntry[]> {
  return inOrder(async () => {
    const entry = toHistoryEntry(result, checked);
    const history = addToHistory(await loadHistory(), entry);
    await browser.storage.local.set({ [key]: history });
    return history;
  });
}

export function clearHistory(): Promise<void> {
  return inOrder(() => browser.storage.local.remove(key));
}
