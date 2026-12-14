# Kontrola zwykłych adresów z dłuższymi ścieżkami

Dodatek do PR #13 w odpowiedzi na uwagę o pustych ścieżkach w klasie zwykłych URL.
Nie zmienia CSV PhiUSIIL, podziału, parametrów modeli ani poprzednich raportów.

## Zestaw

legitimate-path-controls.csv zawiera 12 ręcznie dobranych adresów dokumentacji
Python, Node.js, MDN i GitHub, sprawdzonych jako istniejące strony dokumentacji
14 grudnia 2026. Każdy rekord podaje źródło i datę sprawdzenia.
Etykieta 0 oznacza tu założenie kontrolne: zwykła strona dokumentacji.
To nie jest certyfikat bezpieczeństwa całej domeny ani losowa reprezentatywna próba.
Nie kopiujemy treści dokumentacji; zapisujemy jedynie adresy i informację o źródle.

Dla każdego adresu porównujemy:
- rzeczywistą ścieżkę dokumentacji
- ten sam host z pustą ścieżką
- ten sam host ze ścieżką '/'

Dwa ostatnie warianty są sztucznymi wejściami diagnostycznymi, nie osobnymi
zweryfikowanymi stronami. Pozwalają zmierzyć wpływ samej zmiany ścieżki.
Nie zmieniamy progu modeli 0.5 i nie wykonujemy ponownego uczenia.
Wariant hosta powinien dawać ten sam wynik dla wszystkich trzech zapisów hosta.

## Uruchomienie

W głównym folderze repozytorium aktywuj istniejące środowisko treningowe:

```bash
source ~/Datasets/phishing-ai-guard/.venv/bin/activate
python -m unittest discover -s detection-ml/ml-python -p 'test_path_controls.py' -v
python detection-ml/ml-python/check_path_controls.py
```

Skrypt korzysta wyłącznie z modeli joblib, które sam wcześniej wytrenowałeś lokalnie.
Nie wczytuj tu cudzych plików modeli. Wymaga tej samej wersji scikit-learn co trening
i zatrzymuje się przed wczytaniem modelu, jeśli wersja się różni.
Raport: ~/Datasets/phishing-ai-guard/path-controls-v1/results.json.
Istniejący raport nie jest nadpisywany. Skrypt nie łączy się z siecią.

## Interpretacja

Raport pokazuje liczbę i odsetek alarmów w tej małej próbie oraz każdy przypadek.
Nie obliczamy recall, F1 ani ogólnego odsetka fałszywych alarmów w internecie:
próba zawiera tylko 12 wybranych zwykłych adresów na czterech grupach domen.
Raport jawnie sprawdza nakładanie domen i identycznych URL z treningiem i walidacją.
Nie należy nazywać go niezależnym benchmarkiem. test.csv nie jest czytany.
Wyniki służą diagnozie wpływu ścieżek, nie dostrajaniu modelu do tych 12 stron.

Testy narzędzia wykorzystują małe modele tworzone wyłącznie jako dane testowe.
To nie są wyniki modeli użytkownika i nie zmieniają zapisanych modeli eksperymentu.
