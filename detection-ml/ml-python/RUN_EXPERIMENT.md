# Uruchomienie eksperymentu

Polecenia wykonuj w głównym folderze repozytorium. Dotychczasowy trening wykonano
na Pythonie 3.9.6. Porównanie reguł sprawdzono na Pythonie 3.12.16 i Node 24.24.0.

## Dane i środowisko

Dane: https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset
Źródło i ograniczenia: experiment-notes.md.
Rozpakowany źródłowy CSV zapisz jako ~/Datasets/phishing-ai-guard/phiusiil.csv.
Nie otwieraj stron z tego zbioru.

SHA256 użytego archiwum UCI:
0a639fd03aea6308c5b1c10c92aa23c2ce1505447a9137271865cd0badc9a59a

```bash
python3 -m venv ~/Datasets/phishing-ai-guard/.venv
source ~/Datasets/phishing-ai-guard/.venv/bin/activate
python -m pip install -r detection-ml/ml-python/requirements-experiment.txt
python detection-ml/ml-python/audit_dataset.py
python detection-ml/ml-python/prepare_dataset.py
python detection-ml/ml-python/split_dataset.py
python detection-ml/ml-python/train_baseline.py
python detection-ml/ml-python/train_host_baseline.py
```

Jeśli masz już gotowe dane i raporty, nie powtarzaj przygotowania ani treningu.
Te skrypty nadpisują dotychczasowe wyniki. Zachowaj ich kopię przed zmianami.
Źródłowe etykiety są odwracane: w eksperymencie 1 = phishing, 0 = zwykły adres.

## Porównanie reguł z zapisanymi raportami ML

Wymagany Node 24. Porównanie nie wymaga bibliotek pip ani instalacji npm.
Nie wczytuje modeli joblib i nie otwiera stron. Nie czyta test.csv.
Używa rzeczywistego adaptera TypeScript z tej kopii repozytorium.

```bash
python3 -m unittest discover -s detection-ml/ml-python -p 'test_compare_validation.py' -v
python3 detection-ml/ml-python/compare_validation.py
```

Opcjonalna inna lokalizacja danych:

```bash
python3 detection-ml/ml-python/compare_validation.py --data-dir /sciezka/do/danych
```

Raport trafia do ~/Datasets/phishing-ai-guard/rules-comparison-v1/validation-results.json.
Nie nadpisuje istniejącego raportu. Przed ponownym uruchomieniem zachowaj lub zmień
nazwę poprzedniego raportu. Zawiera sumy SHA256 źródeł reguł i plików wejściowych.

Raport pokazuje oba kryteria: dowolne ostrzeżenie oraz co najmniej MEDIUM.
Przy braku ostrzeżeń LOW z kontraktu nie jest automatycznie wykryciem.
Niepoprawne wejścia są jawnie liczone i traktowane jako brak wykrycia.
Wyniki ML pochodzą z wcześniejszych raportów zgodnych z manifestem, nie z nowego treningu.

To porównanie dotyczy tylko tekstu URL. Nie obejmuje formularzy i ukrytych poleceń AI.
Nie zmieniaj reguł ani modeli na podstawie zestawu testowego.
Dane i modele pozostają poza repozytorium.
