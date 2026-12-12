import './style.css';
import { analyzeUrlResult } from '../../../detection-ml/rules-ts/url-analysis-result.ts';
import type {
  AnalysisResult,
  AnalysisWarning,
  RiskLevel,
  WarningCategory,
} from '../../../docs/analysis-contract.ts';
import { getActiveTab, isWebPageUrl } from '../../lib/active-tab';
import { getPageInfo, type PageInfo } from '../../lib/page-info';
import { getPageWarnings, mergeWarnings } from '../../lib/page-checks';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App element not found');
}

app.innerHTML = `
  <main>
    <h1>Phishing AI Guard</h1>
    <p>A quick check of the address, forms and hidden text</p>

    <button id="check-tab" type="button">Check this page</button>

    <form id="check-form">
      <label for="address">Or paste an address to check</label>
      <input
        id="address"
        type="text"
        placeholder="https://demobnak.example"
        autocomplete="off"
        spellcheck="false"
        required
      />
      <button type="submit" class="secondary">Check address</button>
    </form>

    <section
      id="result"
      aria-live="polite"
      aria-atomic="true"
      hidden
    ></section>

    <p class="note">
      The check runs in your browser and uses simple rules.
      For now the brand list has only DemoBank, a made up bank.
      No warnings does not mean the page is safe.
    </p>
  </main>
`;

const form = document.querySelector<HTMLFormElement>('#check-form');
const input = document.querySelector<HTMLInputElement>('#address');
const output = document.querySelector<HTMLElement>('#result');
const tabButton = document.querySelector<HTMLButtonElement>('#check-tab');

if (!form || !input || !output || !tabButton) {
  throw new Error('Form elements not found');
}

const addressInput = input;
const resultPanel = output;
const checkTabButton = tabButton;

function showMessage(title: string, text: string): void {
  const heading = document.createElement('h2');
  heading.textContent = title;

  const message = document.createElement('p');
  message.textContent = text;

  resultPanel.replaceChildren(heading, message);
  resultPanel.hidden = false;
}

const riskLabels: Record<RiskLevel, string> = {
  LOW: 'Low risk',
  MEDIUM: 'Medium risk',
  HIGH: 'High risk',
};

// Where the warning comes from, shown next to its title.
const categoryLabels: Record<WarningCategory, string> = {
  domain: 'Address',
  brand_mismatch: 'Address',
  form: 'Form',
  prompt_injection: 'Hidden text',
  ml_model: 'ML model',
};

function renderWarning(warning: AnalysisWarning): HTMLLIElement {
  const item = document.createElement('li');

  const source = document.createElement('span');
  source.className = 'source';
  source.textContent = categoryLabels[warning.category];

  const title = document.createElement('strong');
  title.textContent = warning.title;

  const explanation = document.createElement('p');
  explanation.textContent = warning.explanation;

  item.append(source, title, explanation);

  // details is optional, so check it before reading.
  const brand = warning.details?.brand;
  if (brand !== undefined) {
    const detail = document.createElement('p');
    detail.className = 'note';
    detail.textContent = `Brand: ${String(brand)}`;
    item.append(detail);
  }

  return item;
}

function renderResult(result: AnalysisResult): void {
  if (!result.ok) {
    showMessage('Could not check the address', result.error);
    return;
  }

  resultPanel.replaceChildren();
  resultPanel.hidden = false;

  const hasWarnings = result.warnings.length > 0;

  // No warnings is not the same as safe, so it gets a neutral grey badge.
  const badge = document.createElement('p');
  badge.className = hasWarnings
    ? `risk risk-${result.riskLevel.toLowerCase()}`
    : 'risk risk-none';
  badge.textContent = hasWarnings
    ? riskLabels[result.riskLevel]
    : 'No warnings';

  const heading = document.createElement('h2');
  heading.textContent = hasWarnings
    ? 'Found something you should check'
    : 'Our rules found nothing';

  const address = document.createElement('p');
  address.textContent = `Checked address: ${result.url}`;

  resultPanel.append(badge, heading, address);

  if (hasWarnings) {
    const list = document.createElement('ul');
    list.append(...result.warnings.map(renderWarning));
    resultPanel.append(list);
  }

  if (result.riskLevel === 'LOW') {
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = hasWarnings
      ? 'Low risk does not mean the page is safe.'
      : 'No warnings does not mean the page is safe.';
    resultPanel.append(note);
  }
}

/**
 * Analyzes the address, adds warnings found inside the page (if any),
 * shows the result and returns it.
 */
function checkAddress(
  url: string,
  pageWarnings: readonly AnalysisWarning[] = [],
): AnalysisResult {
  let result = analyzeUrlResult(url);

  if (result.ok) {
    result = mergeWarnings(result, pageWarnings);

    // Show the cleaned address (without tokens after ? or #),
    // so the user knows what was analyzed.
    addressInput.value = result.url;
  }

  renderResult(result);
  return result;
}

function showNote(text: string): void {
  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = text;
  resultPanel.append(note);
}

async function tryGetPageWarnings(
  tabId: number,
  url: string,
): Promise<AnalysisWarning[] | null> {
  try {
    return await getPageWarnings(tabId, url);
  } catch {
    // Some pages (e.g. the Chrome Web Store) do not allow reading them.
    return null;
  }
}

function renderPageInfo(info: PageInfo | null): void {
  const box = document.createElement('div');
  box.className = 'page-info';

  const heading = document.createElement('h3');
  heading.textContent = 'What the page says about itself';
  box.append(heading);

  if (!info) {
    const message = document.createElement('p');
    message.textContent = 'Could not read this page.';
    box.append(message);
    resultPanel.append(box);
    return;
  }

  const title = document.createElement('p');
  title.textContent = `Title: ${info.title || '(no title)'}`;

  const siteName = document.createElement('p');
  siteName.textContent = info.siteName
    ? `Company name: ${info.siteName}`
    : 'Company name: the page does not give one';

  box.append(title, siteName);
  resultPanel.append(box);
}

async function showPageInfo(tabId: number): Promise<void> {
  try {
    renderPageInfo(await getPageInfo(tabId));
  } catch {
    // Some pages (e.g. the Chrome Web Store) do not allow reading them.
    renderPageInfo(null);
  }
}

checkTabButton.addEventListener('click', async () => {
  checkTabButton.disabled = true;

  try {
    const tab = await getActiveTab();

    if (!tab) {
      showMessage(
        'Could not read the address',
        'The browser did not share the address of this tab.',
      );
      return;
    }

    if (!isWebPageUrl(tab.url)) {
      showMessage(
        'We do not check this page',
        'This is a browser page or a file from your disk. ' +
          'We only check websites (http and https).',
      );
      return;
    }

    const pageWarnings = await tryGetPageWarnings(tab.id, tab.url);
    const result = checkAddress(tab.url, pageWarnings ?? []);

    if (result.ok && pageWarnings === null) {
      showNote(
        'Could not check forms and hidden text on this page.',
      );
    }

    await showPageInfo(tab.id);
  } catch {
    showMessage(
      'Could not read the address',
      'Try to close the extension popup and open it again.',
    );
  } finally {
    checkTabButton.disabled = false;
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = checkAddress(addressInput.value);

  if (result.ok) {
    showNote(
      'Only the address was checked. To check forms and hidden text, ' +
        'open the page and click "Check this page".',
    );
  }
});
