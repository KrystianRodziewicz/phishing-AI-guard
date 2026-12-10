# Security lab

Część cyber projektu: wykrywanie ataków na stronie, testy oszukiwania
analizatora i sprawdzanie prywatności. Wszystko testujemy tylko na
własnych stronach i domenach `.example` oraz `.test`.

Każdy analizator zwraca ostrzeżenia w formacie
`AnalysisWarning` z `docs/analysis-contract.ts`.

## Co tu jest

| Folder | Co robi |
|---|---|
| `form-analyzer/` | sprawdza formularze z polem hasła: HTTP, wysyłka na inną domenę, metoda GET |
| `prompt-injection/` | szuka ukrytych poleceń dla asystentów AI |
| `evasion-tests/` | adresy podrabiające DemoBank i lista luk analizatora adresów |
| `education-data/` | proste wyjaśnienia każdego kodu ostrzeżenia do trybu edukacyjnego |
| `test-pages/` | strony testowe: bezpieczne logowanie, formularz phishingowy, prompt injection |
| `privacy-audit.md` | co rozszerzenie czyta, a czego nie |

## Kody ostrzeżeń

| Kod | Kategoria | Poziom |
|---|---|---|
| `password_on_http_page` | `form` | HIGH |
| `password_sent_over_http` | `form` | HIGH |
| `password_sent_to_other_site` | `form` | MEDIUM |
| `password_sent_via_get` | `form` | HIGH |
| `hidden_prompt_injection` | `prompt_injection` | HIGH |
| `hidden_ai_text` | `prompt_injection` | MEDIUM |

## Jak podpiąć do okienka

Każdy analizator ma dwie części. Funkcja `collect...InPage` działa na
stronie i zbiera dane. Funkcja `analyze...` działa w okienku i zwraca
ostrzeżenia. Dzięki temu analizę da się testować bez przeglądarki.

```ts
import { browser } from 'wxt/browser';
import { analyzeUrlResult } from '../../../detection-ml/rules-ts/url-analysis-result.ts';
import { collectFormsInPage, analyzeForms } from '../../../security-lab/form-analyzer/form-analyzer.ts';
import { collectHiddenTextsInPage, analyzeHiddenTexts } from '../../../security-lab/prompt-injection/prompt-injection.ts';

const [forms] = await browser.scripting.executeScript({
  target: { tabId },
  func: collectFormsInPage,
});
const [hidden] = await browser.scripting.executeScript({
  target: { tabId },
  func: collectHiddenTextsInPage,
});

const result = analyzeUrlResult(url);
if (result.ok) {
  const warnings = [
    ...result.warnings,
    ...analyzeForms(url, forms?.result ?? []),
    ...analyzeHiddenTexts(hidden?.result ?? []),
  ];
}
```

Ten kod przechodzi `npm run compile` i `npm run build`.
Uprawnienia `activeTab` i `scripting` już są, nic nie trzeba dodawać.
Po dołożeniu ostrzeżeń z formularzy i prompt injection `riskLevel`
trzeba policzyć jeszcze raz jako najwyższy poziom ze wszystkich ostrzeżeń.

## Testy

```
node --experimental-strip-types --test security-lab/*/*.test.mjs
```

Rozszerzenie nie sprawdza plików z dysku (`file://`), więc strony testowe
trzeba podać przez lokalny serwer, np.
`python -m http.server 8000 -d security-lab/test-pages`,
i otworzyć `http://localhost:8000/02-phishing-form.html`.
