# Eksperyment z analizą adresów URL

Źródło: PhiUSIIL Phishing URL (Website), UCI, zbiór 967.
Autorzy: Arvind Prasad i Shalini Chandra.
https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset
Licencja źródła: CC BY 4.0.

## Przygotowanie
- Dane i modele są zapisywane poza repozytorium w ~/Datasets/phishing-ai-guard.
- Usunięto 425 powtórzeń adresów po przycięciu białych znaków.
- Wykluczono 766 adresów phishingowych bez rozpoznanego sufiksu domeny.
- Pozostało 234604 rekordów.
- Etykieta eksperymentu: 1 = phishing, 0 = zwykły adres.
- To odwrócenie etykiet źródłowych UCI.
- Podział grupuje adresy według domeny rejestrowalnej z uwzględnieniem prywatnych sufiksów.
- Grupy domen nie nakładają się między treningiem, walidacją i testem.
- Trening: 160951 rekordów, walidacja: 36821, test: 36832.
- Ekstrakcja cech nie otwiera badanych stron.

## Wyniki walidacji przy progu 0.5
| Model | Precision | Recall | F1 | Odsetek fałszywych alarmów |
| --- | ---: | ---: | ---: | ---: |
| Bez jawnej cechy protokołu | 97.54% | 66.56% | 79.12% | 1.35% |
| Tylko sześć cech hosta | 82.91% | 41.07% | 54.93% | 6.82% |

Wariant bez jawnej cechy protokołu nadal korzysta z cech ścieżki i innych części URL.
Wariant hosta korzysta z długości hosta, liczby kropek, myślników,
cyfr, różnych znaków oraz informacji czy host jest adresem IP.

## Ograniczenia
W treningu wszystkie zwykłe adresy mają HTTPS i pustą ścieżkę.
Wśród phishingowych HTTPS tylko 5.10% ma pustą ścieżkę.
Model może korzystać ze sposobu przygotowania zbioru.
Usunięcie samej cechy protokołu nie usuwa tego problemu.
Wykluczenie 766 adresów dotyczyło tylko phishingu i ogranicza pokrycie danych.
Wyniki dotyczą tego zbioru i nie mierzą skuteczności na bieżących stronach.
Nie wykonano jeszcze porównania z pełnym analizatorem reguł TypeScript.
Zestawu testowego nie użyto do oceny modeli.
