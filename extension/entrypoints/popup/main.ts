import './style.css';
import { analyzeUrlResult } from '../../../detection-ml/rules-ts/url-analysis-result.ts';
import type {
  AnalysisSuccess,
  AnalysisWarning,
  RiskLevel,
} from '../../../docs/analysis-contract.ts';
import { getActiveTab, isWebPageUrl } from '../../lib/active-tab';
import { getAddressView } from '../../lib/address-parts';
import { getLesson } from '../../lib/education';
import { loadLearnMode, saveLearnMode } from '../../lib/learn-mode';
import type { CheckedPart, HistoryEntry } from '../../lib/history';
import { clearHistory, loadHistory, saveCheck } from '../../lib/history-storage';
import { getPageWarnings, mergeWarnings } from '../../lib/page-checks';

const form = document.querySelector<HTMLFormElement>('#check-form');
const input = document.querySelector<HTMLInputElement>('#address');
const error = document.querySelector<HTMLElement>('#address-error');
const output = document.querySelector<HTMLElement>('#result');
const historyBox = document.querySelector<HTMLDetailsElement>('#history');
const historyItems = document.querySelector<HTMLOListElement>('#history-list');
const clearButton = document.querySelector<HTMLButtonElement>('#clear-history');
const learnSwitch = document.querySelector<HTMLInputElement>('#learn-mode');

if (
  !form ||
  !input ||
  !error ||
  !output ||
  !historyBox ||
  !historyItems ||
  !clearButton ||
  !learnSwitch
) {
  throw new Error('Popup elements not found');
}

const historyPanel = historyBox;
const historyList = historyItems;
const learnToggle = learnSwitch;

const addressInput = input;
const addressError = error;
const resultPanel = output;

// Goes up with every check. An older check that ends late is ignored.
let currentCheck = 0;

// When on, every warning gets a short lesson from security-lab.
let learnMode = false;

// The result on screen, so it can be drawn again when learn mode changes.
let shown: { result: AnalysisSuccess; note?: string } | null = null;

// Asked once. Also tells if the popup is in an incognito window.
const openTab = getActiveTab();

/** Nothing is saved in incognito, and when we can't tell, we don't save. */
const canSaveHistory: Promise<boolean> = openTab.then(
  (tab) => tab !== null && !tab.incognito,
  () => false,
);

const riskLabels: Record<RiskLevel, string> = {
  LOW: 'Low risk',
  MEDIUM: 'Medium risk',
  HIGH: 'High risk',
};

const riskOrder: Record<RiskLevel, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

// Icon ids from index.html. Codes without an icon get "alert".
const icons: Record<string, string> = {
  http_address: 'lock',
  ip_address_host: 'hash',
  userinfo_in_url: 'at',
  password_on_http_page: 'lock',
  password_sent_over_http: 'lock',
  password_sent_to_other_site: 'arrow',
  password_sent_via_get: 'eye',
  hidden_prompt_injection: 'hidden',
  hidden_ai_text: 'hidden',
};

function createText(
  tag: 'p' | 'span' | 'mark',
  className: string,
  text: string,
): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function showIcon(id: string, className: string): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(namespace, 'svg');
  const use = document.createElementNS(namespace, 'use');

  icon.setAttribute('class', className);
  icon.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#${id}`);
  icon.append(use);

  return icon;
}

/**
 * Brand warnings are shown next to the risk level, because the address above
 * already points at the brand. Other warnings return null and get a row.
 */
function getBrandNote(warning: AnalysisWarning): string | null {
  const brand = warning.details?.brand;
  if (brand === undefined) return null;

  switch (warning.code) {
    case 'brand_name_outside_official_domain':
      return `not an official ${brand} domain`;
    case 'brand_typo_candidate':
      return `looks like ${brand}, check the spelling`;
    default:
      return null;
  }
}

function createAddress(result: AnalysisSuccess): HTMLElement[] {
  const { parts, path } = getAddressView(result);
  const address = createText('p', 'address', '');

  for (const { text, risk } of parts) {
    address.append(
      risk ? createText('mark', risk.toLowerCase(), text) : text,
    );
  }

  return path ? [address, createText('p', 'path', path)] : [address];
}

function createVerdict(result: AnalysisSuccess): HTMLElement {
  const hasWarnings = result.warnings.length > 0;
  const verdict = createText('p', 'verdict', '');

  // No warnings is not the same as safe, so it stays neutral.
  verdict.append(
    hasWarnings
      ? createText(
          'span',
          `risk ${result.riskLevel.toLowerCase()}`,
          riskLabels[result.riskLevel],
        )
      : createText('span', 'risk', 'No warnings'),
  );

  const notes = result.warnings
    .map(getBrandNote)
    .filter((note) => note !== null);

  if (result.riskLevel === 'LOW') notes.push("but that doesn't mean it's safe");
  if (notes.length > 0) verdict.append(`, ${notes.join(', ')}`);

  return verdict;
}

function createLesson(code: string): HTMLElement | null {
  const lesson = getLesson(code);
  if (!lesson) return null;

  const box = document.createElement('div');
  box.className = 'lesson';
  box.append(
    createText('p', 'lesson-label', 'What it means'),
    createText('p', '', lesson.whatItMeans),
    createText('p', 'lesson-label', 'How to check'),
    createText('p', '', lesson.howToCheck),
    createText('p', 'lesson-label', 'Example'),
    createText('p', 'example', lesson.example),
  );
  return box;
}

function createRow(warning: AnalysisWarning): HTMLElement {
  const row = document.createElement('details');
  const title = document.createElement('summary');

  title.append(
    showIcon(
      icons[warning.code] ?? 'alert',
      `icon ${warning.severity.toLowerCase()}`,
    ),
    createText('span', 'title', warning.title),
    showIcon('chevron', 'chevron'),
  );

  row.append(title, createText('p', 'explanation', warning.explanation));

  const lesson = learnMode ? createLesson(warning.code) : null;
  if (lesson) row.append(lesson);

  return row;
}

function showResult(result: AnalysisSuccess, note?: string): void {
  shown = { result, note };
  const header = document.createElement('header');
  header.append(...createAddress(result), createVerdict(result));
  if (note) header.append(createText('p', 'note', note));

  // Brand warnings normally sit next to the risk level. In learn mode they
  // get a row too, so their lesson has a place.
  const rows = result.warnings
    .filter((warning) => learnMode || getBrandNote(warning) === null)
    .sort((a, b) => riskOrder[a.severity] - riskOrder[b.severity])
    .map(createRow);

  // In learn mode the most serious warning opens on its own.
  if (learnMode && rows[0] instanceof HTMLDetailsElement) rows[0].open = true;

  resultPanel.replaceChildren(header, ...rows);
}

function showMessage(title: string, text: string): void {
  shown = null;
  const header = document.createElement('header');
  header.append(
    createText('p', 'verdict risk', title),
    createText('p', 'note', text),
  );
  resultPanel.replaceChildren(header);
}

function showAddressError(text: string): void {
  addressError.textContent = text;
  addressError.hidden = text === '';
  addressInput.setAttribute('aria-invalid', String(text !== ''));
}

function formatTime(time: string): string {
  return new Date(time).toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function createHistoryItem(entry: HistoryEntry): HTMLElement {
  const item = document.createElement('li');
  const host = entry.site.replace(/^https?:\/\//, '');
  const label = entry.risk ? riskLabels[entry.risk] : 'No warnings';
  const risk = createText(
    'span',
    `history-risk ${entry.risk?.toLowerCase() ?? ''}`,
    entry.checked === 'address' ? `${label} (address)` : label,
  );

  item.title = `${entry.site}\n${formatTime(entry.time)}`;
  item.append(createText('span', 'history-url', host), risk);
  return item;
}

function showHistory(history: HistoryEntry[]): void {
  historyList.replaceChildren(...history.map(createHistoryItem));
  historyPanel.hidden = history.length === 0;
}

/** History is extra. If saving fails, the check result still shows. */
function remember(result: AnalysisSuccess, checked: CheckedPart): void {
  canSaveHistory
    .then((canSave) => (canSave ? saveCheck(result, checked) : null))
    .then((history) => history && showHistory(history))
    .catch(() => {});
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

/** Checks the open tab. Runs on its own when the popup opens. */
async function checkOpenTab(): Promise<void> {
  const check = ++currentCheck;
  const isOld = (): boolean => check !== currentCheck;

  const tab = await openTab;
  if (isOld()) return;

  if (!tab) {
    showMessage(
      "Can't see this page",
      'Open a website and click the extension icon again.',
    );
    return;
  }

  if (!isWebPageUrl(tab.url)) {
    showMessage('Nothing to check here', 'This works only on websites.');
    return;
  }

  const result = analyzeUrlResult(tab.url);

  if (!result.ok) {
    showMessage("Can't check this page", result.error);
    return;
  }

  const pageWarnings = await tryGetPageWarnings(tab.id, tab.url);
  if (isOld()) return;

  const fullResult = mergeWarnings(result, pageWarnings ?? []);
  showResult(
    fullResult,
    pageWarnings === null ? "Couldn't check forms and hidden text" : undefined,
  );
  remember(fullResult, pageWarnings === null ? 'address' : 'page');
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = analyzeUrlResult(addressInput.value);

  if (!result.ok) {
    showAddressError(result.error);
    return;
  }

  currentCheck += 1;
  showAddressError('');
  addressInput.value = '';
  showResult(result, 'Only the address was checked');
  remember(result, 'address');
});

addressInput.addEventListener('input', () => showAddressError(''));

clearButton.addEventListener('click', () => {
  clearHistory()
    .then(() => showHistory([]))
    .catch(() => {});
});

loadHistory()
  .then(showHistory)
  .catch(() => {});

function setLearnMode(on: boolean): void {
  learnMode = on;
  learnToggle.checked = on;
  if (shown) showResult(shown.result, shown.note);
}

learnToggle.addEventListener('change', () => {
  setLearnMode(learnToggle.checked);
  saveLearnMode(learnToggle.checked).catch(() => {});
});

loadLearnMode()
  .then((on) => {
    // The user may have clicked the switch before the setting loaded.
    if (on && !learnMode) setLearnMode(true);
  })
  .catch(() => {});

checkOpenTab().catch(() => {
  showMessage("Can't check this page", 'Close this popup and open it again.');
});
