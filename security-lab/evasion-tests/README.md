# Oszukiwanie analizatora adresów

Sprawdzam, czy da się podrobić adres DemoBank tak, żeby analizator
z `extension/lib/url-analyzer.ts` nic nie zauważył.
Używam tylko domen `.example` i `.test` oraz zmyślonego DemoBanku.

Przypadki są w `url-evasion-cases.json`, a test w `url-evasion.test.mjs`.

```
node --experimental-strip-types --test security-lab/evasion-tests/url-evasion.test.mjs
```

## Jak czytać test

- `knownGap: false` to próba, którą analizator dziś łapie.
  Zwykły test pilnuje, żeby tak zostało.
- `knownGap: true` to znana luka. Test ma znacznik `todo`,
  więc pokazuje problem, ale nie blokuje CI.
- Gdy ktoś naprawi lukę, test "Lista znanych luk jest aktualna"
  napisze, którą. Wtedy wystarczy zmienić jej `knownGap` na `false`.

## Znalezione luki (stan z 2026-12-10)

| Adres | Sztuczka | Dlaczego przechodzi |
|---|---|---|
| `demo-bank.example` | myślnik w nazwie | host jest dzielony na części po `.` i `-`, a żadna część nie przypomina `demobank` |
| `demo.bank.example` | kropka w nazwie | to samo co wyżej |
| `d.e.m.o.b.a.n.k.example` | kropka po każdej literze | to samo co wyżej |
| `dem0b4nk.example` | 0 zamiast o, 4 zamiast a | literówka liczy tylko jedną zmianę |
| `d3m0bank.example` | 3 zamiast e, 0 zamiast o | jak wyżej |
| `dernobank.example` | rn wygląda jak m | dwie litery zamiast jednej to więcej niż jedna zmiana |
| `clemobank.example` | cl wygląda jak d | jak wyżej |
| `dеmоbаnk.example` (cyrylica) | trzy litery cyrylicą | punycode `xn--dmbnk-6ve6a3e` nie przypomina nazwy marki |
| `dmeobnak.example` | dwie przestawione pary | literówka liczy tylko jedną zamianę |
| `dem0-bank.example` | cyfra i myślnik | obie sztuczki naraz |
| `login-secure.evil.test/demobank/login` | marka w ścieżce | analizator patrzy tylko na host, tak jest z założenia |

Ciekawostka: `dеmobank.example` z jedną literą cyrylicą jest wykrywany,
ale przypadkiem. Punycode to `xn--dmobank-7gg`, a `dmobank` to `demobank`
bez jednej litery.

## Pomysły na poprawki

1. **Sklejanie części hosta.** Przed porównaniem usunąć `-` i `.`
   z nazwy przed główną domeną (`demo-bank` daje `demobank`).
   Łapie trzy pierwsze luki i `dem0-bank` razem z punktem 2.
2. **Zamiana podobnych znaków przed porównaniem.** `0` na `o`, `4` na `a`,
   `3` na `e`, `1` na `l`, `rn` na `m`, `cl` na `d`, `vv` na `w`.
   PR #10 robi to dla `0` i `4`, ale nie jest jeszcze podpięty
   pod analizator. Po podpięciu złapie `dem0b4nk`, a `d3m0bank` nadal nie.
3. **Cyrylica przed punycode.** Zamienić litery cyrylicy, które wyglądają
   jak łacińskie (`а е о р с х`), i dopiero wtedy porównać z marką.
   Druga opcja: ostrzegać zawsze, gdy host miesza alfabety.
4. **Odległość edycyjna zamiast jednej zmiany.** Dopuścić dwie zmiany
   dla nazw od 8 liter. Łapie `dmeobnak`. Trzeba sprawdzić,
   czy nie daje fałszywych alarmów na zwykłych domenach.
5. **Marka w ścieżce** może dać słabą wskazówkę LOW, ale tylko gdy
   w tym samym adresie jest też inny sygnał. Sama ścieżka to za mało.

## Co analizator robi dobrze

Łapie jedną podmienioną albo dopisaną literę, wielkie litery,
prawdziwą domenę przed obcą (`demobank.example.evil.test`),
zakodowaną kropkę `%2e`, prawdziwą domenę przed `@`
oraz adres IP zapisany jako liczba, szesnastkowo albo jako IPv6.

Adresy z literami pełnej szerokości, chińską kropką `。` albo kropką
na końcu przeglądarka i tak zamienia na `demobank.example`.
To prawdziwa domena, więc brak ostrzeżenia jest tu poprawny.
