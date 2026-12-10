# Audyt prywatności rozszerzenia

Stan z 2026-12-10, `main` po PR #4, #8, #11 i #12.
Sprawdzone: `wxt.config.ts`, zbudowany `manifest.json`, kod w `extension/`
i zbudowany kod w `.output/chrome-mv3`.

## Wynik w skrócie

Rozszerzenie nie czyta haseł ani wartości pól formularzy.
Niczego nie wysyła do sieci i niczego nie zapisuje.
Jest jedna rzecz do poprawy: niepotrzebny skrypt na stronach Google.

## Co sprawdziłem

| Pytanie | Odpowiedź | Gdzie |
|---|---|---|
| Jakie uprawnienia? | tylko `activeTab` i `scripting` | `wxt.config.ts` |
| Dostęp do wszystkich stron (`host_permissions`, `<all_urls>`)? | nie | manifest |
| Czy czyta hasła albo pola formularzy? | nie | `lib/page-info.ts` czyta tylko tytuł i `og:site_name` |
| Czy coś wysyła do sieci? | nie | brak `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` w kodzie |
| Czy coś zapisuje? | nie | brak `storage`, `localStorage`, ciasteczek, historii |
| Czy tekst ze strony może wstrzyknąć HTML do okienka? | nie | tytuł i nazwa idą przez `textContent`, `innerHTML` ma tylko stały szablon |
| Czy strona jest czytana bez kliknięcia? | nie, poza punktem 1 niżej | `activeTab` działa dopiero po kliknięciu ikony |

Jedyne `fetch` w zbudowanym kodzie to wstawka Vite (modulepreload),
która wczytuje pliki samego rozszerzenia. Nie dotyka stron ani sieci.

## Do poprawy

1. **Skrypt na stronach Google (do usunięcia).**
   `extension/entrypoints/content.ts` to pozostałość szablonu WXT.
   Przez niego manifest ma `content_scripts` dla `*://*.google.com/*`.
   Skrypt tylko wypisuje "Hello content.", ale Chrome i tak pokaże
   uprawnienie do danych na google.com i uruchomi go bez kliknięcia.
   Wystarczy usunąć ten plik. Przy okazji można usunąć
   `components/counter.ts` i `assets/typescript.svg`, też z szablonu.
2. **Nazwa firmy podana przez stronę.** Okienko pokazuje
   "Nazwa firmy: ..." z `og:site_name`. Strona phishingowa może tam
   wpisać "DemoBank" i okienko to powtórzy. Nagłówek
   "Co strona mówi o sobie" trochę pomaga. Lepiej: gdy nazwa zawiera
   markę z listy, a host nie jest jej domeną, dać ostrzeżenie
   z kategorii `brand_mismatch`, która już jest w kontrakcie.
3. **Długość tytułu.** Tytuł i nazwa nie mają limitu długości.
   Warto przyciąć je do około 100 znaków, żeby strona nie zalała okienka.
4. **Pełny adres w polu tekstowym.** Okienko wpisuje adres karty razem
   z `?` i `#`. To zostaje lokalnie, ale po przejściu na
   `analyzeUrlResult` lepiej pokazywać `result.url`, który jest już
   bez tokenów.

## Moduły z `security-lab`

`collectFormsInPage` czyta tylko strukturę formularzy: czy jest pole
hasła, `action` i `method`. Nie czyta wartości pól.
`collectHiddenTextsInPage` czyta tylko tekst ukryty przed człowiekiem
i komentarze HTML, najwyżej 50 tekstów po 300 znaków.
Pomija `script`, `style` i wartości pól.
Oba moduły zwracają dowody bez danych logowania, `?` i `#`.
