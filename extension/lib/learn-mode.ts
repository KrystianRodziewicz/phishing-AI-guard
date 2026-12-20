import { browser } from 'wxt/browser';

// Only the on/off switch is saved, nothing about pages.
const key = 'learnMode';

export async function loadLearnMode(): Promise<boolean> {
  const saved = await browser.storage.local.get(key);
  return saved[key] === true;
}

export async function saveLearnMode(on: boolean): Promise<void> {
  await browser.storage.local.set({ [key]: on });
}
