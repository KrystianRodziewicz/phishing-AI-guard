# Porównanie reguł URL z ML na walidacji

Reguły pobrano z main, commit c733afa8b592dd6e8bada9808c08315166677793.
Powtórzono też trzy testy i całe porównanie na źródłach PR #13,
commit 75cddc0c967968c1e2bc97db2cbf7cc96922db22; wyniki reguł są identyczne.
Pełne dane liczbowe i sumy kontrolne: validation-comparison.json.

Walidacja: 36821 adresów, w tym 16434 phishingowych i 20387 zwykłych.
Część HTTPS: 28845 adresów, w tym 8458 phishingowych.
Błędy wejścia analizatora: 0. Zestawu testowego nie oceniano.

| Wariant | Recall całość | Fałszywe alarmy | Recall HTTPS |
| --- | ---: | ---: | ---: |
| Reguły: dowolne ostrzeżenie | 48.546% | 0.000% | 0.024% |
| Reguły: co najmniej MEDIUM | 0.006% | 0.000% | 0.012% |
| Tylko HTTP | 48.534% | 0.000% | 0.000% |
| ML: cechy URL z protokołem | 98.588% | 0.044% | 97.257% |
| ML: cechy URL bez jawnego protokołu | 66.557% | 1.354% | 97.801% |
| ML: tylko host | 41.073% | 6.823% | 53.192% |

## Interpretacja

- Dowolne ostrzeżenie reguł wskazało 7978 z 16434 phishingowych adresów; sam protokół HTTP wskazał 7976.
- Na HTTPS dowolne ostrzeżenie wskazało tylko 2 z 8458 phishingowych adresów.
- Kryterium MEDIUM/HIGH wskazało 1 phishingowy adres w całej walidacji.
- Lista marek zawiera tylko fikcyjny DemoBank. Nie mierzymy tu skuteczności ogólnej listy prawdziwych marek.
- Brak fałszywych alarmów w tej walidacji nie dowodzi ich braku w rzeczywistym ruchu.
- Wszystkie zwykłe adresy w źródle używają HTTPS. W treningu wszystkie mają pustą ścieżkę.
- Wysoki wynik modeli z cechami ścieżki może odzwierciedlać sposób zebrania i zapisania danych.
- Wariant bez jawnej cechy protokołu nadal korzysta z innych cech URL. Nie usuwa wszystkich różnic między klasami.
- Dane nie zawierają wejść wymaganych do oceny detektorów formularzy i ukrytych poleceń AI.
- Oba progi reguł pokazano jawnie. Nie wybrano końcowego progu produkcyjnego i nie dostrajano go na teście.
- Wyniki reguł policzono ponownie. Wyniki ML odczytano z wcześniejszych raportów użytkownika po sprawdzeniu zgodności manifestu i liczebności.

## Weryfikacja

- Uruchomiono rzeczywiste reguły TypeScript przez Node 24.24.0 bez pobierania badanych stron.
- Zweryfikowano SHA256 walidacji i manifestu, etykiety, unikalność identyfikatorów oraz zgodność raportów modeli.
- Trzy testy porównania przechodzą: macierz pomyłek, brak wykryć, zachowanie adaptera na sztucznych przykładach.
- Skrypt kończy się błędem przy niezgodnym hashu i odmawia nadpisania istniejącego raportu.
- Pozostawiono zestaw testowy do późniejszej oceny po zamrożeniu metody.
