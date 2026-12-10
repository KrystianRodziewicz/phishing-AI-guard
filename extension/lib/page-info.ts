import { browser } from 'wxt/browser';

export interface PageInfo {
  title: string;
  siteName: string | null;
}

/**
 * Runs inside the web page, not in the popup. Chrome copies only this
 * function into the page, so it must not use anything from outside it.
 * Reads only the page title and the site name the page declares about itself.
 * It never reads form fields or passwords.
 */
function collectPageInfo(): PageInfo {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[property="og:site_name"], meta[name="application-name"]',
  );

  return {
    title: document.title.trim(),
    siteName: meta?.content.trim() || null,
  };
}

/** Runs collectPageInfo on the given tab and returns its result. */
export async function getPageInfo(tabId: number): Promise<PageInfo | null> {
  const [injection] = await browser.scripting.executeScript({
    target: { tabId },
    func: collectPageInfo,
  });

  return injection?.result ?? null;
}
