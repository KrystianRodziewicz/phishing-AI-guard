# Ograniczenia analizy adresów

Analizator sprawdza tekst adresu bez otwierania strony
Wskazówki nie potwierdzają phishingu
Brak wskazówek nie potwierdza bezpieczeństwa

Poniższe przypadki opisują oczekiwane zachowanie obecnych reguł
Wyniki ręcznego sprawdzenia należy zapisać osobno

## Lokalny serwer HTTP

Adres: `http://127.0.0.1/login`

Oczekiwane wskazówki:
- HTTP zamiast HTTPS
- Adres IP zamiast domeny

Ograniczenie:
Takie cechy występują również w poprawnych usługach lokalnych
Nie wystarczają do uznania strony za phishing

Wynik ręcznego sprawdzenia: pokazano host 127.0.0.1 oraz wskazówki dotyczące adresu IP i HTTP

## Podobna nazwa bez potwierdzonego podszywania

Adres: `https://demobonk.example`

Oczekiwana wskazówka:
- Możliwa literówka w nazwie DemoBank

Ograniczenie:
Podobieństwo nazwy nie dowodzi zamiaru podszywania się
Niezależna nazwa może przypadkiem przypominać markę

Wynik ręcznego sprawdzenia: pokazano host demobonk.example oraz wskazówkę o możliwej literówce w nazwie DemoBank

## Kilka podmienionych znaków

Adres: `https://dem0b4nk.example`

Oczekiwany wynik:
- Brak wskazówek z obecnych reguł

Ograniczenie:
Obecna reguła literówek obsługuje pojedyncze zmiany
Nie rozpoznaje wszystkich kombinacji podobnych znaków

Wynik ręcznego sprawdzenia: pokazano host dem0b4nk.example oraz komunikat Brak wskazówek z obecnych reguł

## Marka spoza listy

Adres: `https://login-examplebrand.example`

Oczekiwany wynik:
- Brak wskazówek z obecnych reguł

Ograniczenie:
Obecna lista zawiera wyłącznie fikcyjną markę DemoBank
Inne marki nie są objęte porównaniem

Wynik ręcznego sprawdzenia: pokazano host login-examplebrand.example oraz komunikat Brak wskazówek z obecnych reguł

## Treść strony pozostaje poza analizą URL

Formularze i tekst strony nie są wejściem funkcji analyzeUrl
Zmiana samej treści strony nie wpłynie na wynik tej funkcji

Analiza formularzy oraz potencjalnych prób prompt injection
wymaga osobnych modułów

## Interpretacja wyników

Poziom severity opisuje wstępną ważność wskazówki
Nie jest prawdopodobieństwem oszustwa

Testy na sztucznych przykładach sprawdzają zachowanie kodu
Nie mierzą skuteczności na rzeczywistych stronach phishingowych

## Warunki ręcznego sprawdzenia

Data: 2026-12-02

Sprawdzenie wykonano w okienku lokalnie załadowanego rozszerzenia Chrome
Adresy wklejano do formularza bez otwierania sprawdzanych stron
Obserwacje potwierdzono zrzutami ekranu

Dokładny commit użytego buildu nie został ustalony
Wyniki dotyczą sprawdzonej lokalnej wersji
