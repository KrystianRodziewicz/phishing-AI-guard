import { browser } from 'wxt/browser';

export interface ActiveTab {
  id: number;
  url: string;
  /** True in an incognito window. Nothing from such a tab is saved. */
  incognito: boolean;
}

/**
 * Returns the id and URL of the tab the user is looking at, or null if the
 * browser does not expose them. Needs the "activeTab" permission and must be
 * called after the user opened the popup.
 */
export async function getActiveTab(): Promise<ActiveTab | null> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });

  if (tab?.id === undefined || !tab.url) {
    return null;
  }

  return { id: tab.id, url: tab.url, incognito: tab.incognito };
}

/** True for normal web pages; false for chrome://, file://, about: etc. */
export function isWebPageUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}
