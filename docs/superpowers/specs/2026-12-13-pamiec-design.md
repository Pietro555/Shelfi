# Pamięć w Ustawieniach – projekt

Zaproponowany Sebie 2026-12-13 (wątek „Dodaj zarządzanie pamięcią w Ustawieniach”), czeka na akceptację.

## Cel
Seba widzi, ile miejsca w telefonie zajmują dane Shelfi (okładki, zdjęcia płyt, zdjęcia artystów, baza)
i może zwolnić miejsce osobno dla każdej kategorii, bez ryzyka utraty czegoś, czego nie da się odzyskać.

## Co jest dziś
- Wszystkie obrazy leżą w jednym folderze `Paths.document/covers` (`src/covers/coverFiles.ts`); baza trzyma
  ścieżki w `albums.cover_path`, `albums.disc_image_path`, `artists.image_path`.
- Powstają pliki, do których baza się nie odwołuje (np. `upsertArtist` nadpisuje `image_path` bez kasowania
  starego pliku, błąd przy ręcznym dodaniu zostawia okładkę).
- „Udostępnij kopię” zapisuje `shelfi-kopia-RRRR-MM-DD.json` w `Paths.cache` i nigdy go nie kasuje; plik zawiera
  wszystkie obrazy w base64, więc bywa duży.
- „Uzupełnij dane płyt” (`/enrich`) umie dociągnąć zdjęcia artystów i płyt, ale nie okładki.

## Zakres
- Ustawienia → Dane → nowy wiersz „Pamięć” → ekran `/storage`.
- Na górze: razem zajęte przez Shelfi i wolne miejsce w telefonie.
- Wiersze (nazwa, rozmiar, liczba plików, przycisk):
  - **Okładki płyt** – „Usuń” z potwierdzeniem.
  - **Zdjęcia płyt** – „Usuń” z potwierdzeniem.
  - **Zdjęcia artystów** – „Usuń” z potwierdzeniem.
  - **Nieużywane pliki** – pliki w folderze obrazów bez odwołania w bazie; „Usuń” bez ryzyka dla półki.
  - **Pliki kopii do udostępnienia** – `shelfi-kopia-*.json` w plikach tymczasowych; „Usuń”.
  - **Baza danych** – tylko rozmiar.
- Przycisk nieaktywny, gdy nie ma czego usunąć. Po usunięciu ekran przelicza rozmiary i pokazuje komunikat.
- `/enrich`: nowa karta „Okładki” z przyciskiem „Pobierz brakujące okładki” (Cover Art Archive dla płyt z
  MusicBrainz bez okładki).

## Zasada usuwania danych z półki
Okładki i zdjęcia to dane kolekcji, nie cache. Usuwamy tylko to, co da się pobrać ponownie:
- okładki i zdjęcia płyt – tylko płyt z `mbid` (MusicBrainz),
- zdjęcia artystów – tylko artystów z `mbid`.
Okładki płyt ręcznych zostają. Potwierdzenie mówi, ile plików zostanie usuniętych, ile zostaje i że można je pobrać
ponownie w „Uzupełnij dane płyt”. Plik jest kasowany z dysku dopiero, gdy żaden wiersz bazy już go nie używa.
Usunięcie nie zmienia `updated_at` (to nie jest edycja płyty dla przypomnienia o kopii).

Nieużywane pliki: tylko starsze niż 24 h (świeży plik może właśnie należeć do otwartego podglądu płyty albo
formularza); lista jest liczona na nowo tuż przed kasowaniem.

Znane ograniczenia: „Pobierz brakujące okładki” dociągnie też okładkę płycie z MusicBrainz, której ją celowo
usunięto w edycji. okładka zrobiona aparatem dla płyty z MusicBrainz zostanie usunięta i zastąpiona tą z
Cover Art Archive po ponownym pobraniu (nie da się ich odróżnić po pliku). Potwierdzenie o tym mówi.
Rozmiar bazy to `page_count × page_size` (bez pliku `-wal`), więc może być lekko zaniżony.

## Rozwiązanie
- `src/storage/imageRefs.ts`: `listImageRefs(db)` (ścieżki per kategoria + czy da się usunąć) i
  `clearImages(db, kind)` (zeruje kolumny, zwraca ścieżki plików do skasowania).
- `src/storage/storageReport.ts`: czysta funkcja łącząca odwołania z bazy z listą plików na dysku (dopasowanie
  po nazwie pliku) → rozmiary kategorii, nieużywane pliki, kopie, suma.
- `src/storage/databaseSize.ts`: `PRAGMA page_count * page_size`.
- `src/storage/storageFiles.ts`: adapter `expo-file-system` (lista plików z rozmiarem, kasowanie, wolne miejsce).
- `src/storage/formatBytes.ts`: „340 KB”, „1,2 MB” (po polsku, przecinek).
- `src/covers/fillMissingCovers.ts`: uzupełnianie okładek (`coverUrls` + `downloadCover`).
- Na web ekran pokazuje, że zarządzanie pamięcią działa tylko w telefonie.
- Bez nowych bibliotek, bez migracji.

## Podejścia
1. **Wybrane:** kategorie z rozmiarem i usuwaniem tylko tego, co da się odzyskać, plus sprzątanie nieużywanych
   plików i starych kopii. Daje to, o co prosił Seba, bez ryzyka utraty własnych zdjęć.
2. Usuwanie wszystkich obrazów w kategorii, także ręcznych – prostsze, ale może bezpowrotnie skasować zdjęcia
   z aparatu; odrzucone.
3. Jedno „Wyczyść pamięć” (tylko nieużywane pliki i kopie) – najbezpieczniejsze, ale nie daje kontroli per
   kategoria, o którą prosił Seba; zostaje jako część podejścia 1.

## Poza zakresem
- Kompresja/zmniejszanie okładek, automatyczne sprzątanie w tle, ekran „O aplikacji” i aktualizacje (inny wątek).
