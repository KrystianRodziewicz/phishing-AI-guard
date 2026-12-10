import './style.css';
import { analyzeUrlResult } from '../../../detection-ml/rules-ts/url-analysis-result.ts';
import type {
  AnalysisResult,
  AnalysisWarning,
  RiskLevel,
} from '../../../docs/analysis-contract.ts';
import { getActiveTab, isWebPageUrl } from '../../lib/active-tab';
import { getPageInfo, type PageInfo } from '../../lib/page-info';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Nie znaleziono elementu app');
}

app.innerHTML = `
  <main>
    <h1>Phishing AI Guard</h1>
    <p>Wstępna analiza adresu strony</p>

    <button id="check-tab" type="button">Sprawdź tę stronę</button>

    <form id="check-form">
      <label for="address">Albo wklej adres do sprawdzenia</label>
      <input
        id="address"
        type="text"
        placeholder="https://demobnak.example"
        autocomplete="off"
        spellcheck="false"
        required
      />
      <button type="submit" class="secondary">Sprawdź adres</button>
    </form>

    <section
      id="result"
      aria-live="polite"
      aria-atomic="true"
      hidden
    ></section>

    <p class="note">
      Analiza działa lokalnie na podstawie prostych reguł
      Obecna lista marek zawiera tylko fikcyjny DemoBank
      Brak wskazówek nie potwierdza bezpieczeństwa
    </p>
  </main>
`;

const form = document.querySelector<HTMLFormElement>('#check-form');
const input = document.querySelector<HTMLInputElement>('#address');
const output = document.querySelector<HTMLElement>('#result');
const tabButton = document.querySelector<HTMLButtonElement>('#check-tab');

if (!form || !input || !output || !tabButton) {
  throw new Error('Nie znaleziono elementów formularza');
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
  LOW: 'Niskie ryzyko',
  MEDIUM: 'Średnie ryzyko',
  HIGH: 'Wysokie ryzyko',
};

function renderWarning(warning: AnalysisWarning): HTMLLIElement {
  const item = document.createElement('li');

  const title = document.createElement('strong');
  title.textContent = warning.title;

  const explanation = document.createElement('p');
  explanation.textContent = warning.explanation;

  item.append(title, explanation);

  // details is optional, so check it before reading.
  const brand = warning.details?.brand;
  if (brand !== undefined) {
    const detail = document.createElement('p');
    detail.className = 'note';
    detail.textContent = `Marka: ${String(brand)}`;
    item.append(detail);
  }

  return item;
}

function renderResult(result: AnalysisResult): void {
  if (!result.ok) {
    showMessage('Nie udało się sprawdzić adresu', result.error);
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
    : 'Brak wskazówek';

  const heading = document.createElement('h2');
  heading.textContent = hasWarnings
    ? 'Znaleziono wskazówki wymagające sprawdzenia'
    : 'Brak wskazówek z obecnych reguł';

  const address = document.createElement('p');
  address.textContent = `Sprawdzony adres: ${result.url}`;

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
      ? 'Niskie ryzyko nie potwierdza, że strona jest bezpieczna.'
      : 'Brak wskazówek nie potwierdza, że strona jest bezpieczna.';
    resultPanel.append(note);
  }
}

/** Analyzes the address, shows the result and returns it. */
function checkAddress(url: string): AnalysisResult {
  const result = analyzeUrlResult(url);

  // Show the cleaned address (without tokens after ? or #),
  // so the user knows what was analyzed.
  if (result.ok) {
    addressInput.value = result.url;
  }

  renderResult(result);
  return result;
}

function renderPageInfo(info: PageInfo | null): void {
  const box = document.createElement('div');
  box.className = 'page-info';

  const heading = document.createElement('h3');
  heading.textContent = 'Co strona mówi o sobie';
  box.append(heading);

  if (!info) {
    const message = document.createElement('p');
    message.textContent = 'Nie udało się odczytać tej strony.';
    box.append(message);
    resultPanel.append(box);
    return;
  }

  const title = document.createElement('p');
  title.textContent = `Tytuł: ${info.title || '(brak tytułu)'}`;

  const siteName = document.createElement('p');
  siteName.textContent = info.siteName
    ? `Nazwa firmy: ${info.siteName}`
    : 'Nazwa firmy: strona jej nie podaje';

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
        'Nie udało się odczytać adresu',
        'Przeglądarka nie udostępniła adresu tej karty.',
      );
      return;
    }

    if (!isWebPageUrl(tab.url)) {
      showMessage(
        'Tej strony nie sprawdzamy',
        'To strona wewnętrzna przeglądarki albo plik z dysku. ' +
          'Sprawdzamy tylko strony internetowe (http i https).',
      );
      return;
    }

    checkAddress(tab.url);
    await showPageInfo(tab.id);
  } catch {
    showMessage(
      'Nie udało się odczytać adresu',
      'Spróbuj zamknąć i ponownie otworzyć okienko rozszerzenia.',
    );
  } finally {
    checkTabButton.disabled = false;
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  checkAddress(addressInput.value);
});
