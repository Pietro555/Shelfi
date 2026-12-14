# Ulubione płyty i dane wydania (nr katalogowy, kraj, łączny czas) – projekt

Data: 2026-12-14. Punkty 4 i 12 z listy po v1.3.1 (wątek D, fala 2).

## Cel

1. Płytę można oznaczyć serduszkiem jako ulubioną, a półkę filtrować po ulubionych (wybór Seby 2026-12-14: samo serduszko).
2. Szczegóły płyty pokazują numer katalogowy, kraj wydania i łączny czas płyty, żeby łatwiej rozróżniać wydania.

## Dane (migracja 0006, tylko dodane kolumny)

- `albums.favorite` (integer 0/1, domyślnie 0): ulubiona płyta.
- `albums.catalog_number` (text, null): numer katalogowy wydania (MB `label-info[].catalog-number`, pierwszy niepusty).
- `albums.country` (text, null): kraj wydania – kod MB (`PL`, `GB`, `XE` = Europa, `XW` = cały świat) albo tekst wpisany ręcznie.
- Dla obu pól z MB: `null` = nie sprawdzano, `''` = sprawdzone, MB nie ma danych (jak `genres` null vs `[]`),
  żeby uzupełnianie nie pytało MB w kółko o te same płyty.
- Łączny czas nie jest kolumną: suma `tracks.length_ms` liczona przy wyświetlaniu.

## Ulubione

- Ekran płyty: serduszko przy tytule; dotknięcie przełącza od razu (bez wchodzenia w edycję).
  Zmiana ustawia `updated_at` (przypomnienie o kopii).
- Panel filtrów półki: przełącznik „Tylko ulubione” (liczony w podsumowaniu filtrów). Bez sortowania.
- Bez znaczka na okładkach w siatce (czytelność, a wątek E rusza teraz ten sam ekran) – można dodać później.

## Dane wydania

- Przy dodawaniu z MusicBrainz numer katalogowy i kraj zapisują się automatycznie.
- Lista wydań przy dodawaniu pokazuje też numer katalogowy (obok kraju i wytwórni).
- Ekran płyty: linia „Nr kat. CDP 7 46208 2 · Wielka Brytania · 52:14”. Kraj: nazwa po polsku z małej mapy
  (najczęstsze kraje + Europa/Świat), nieznany kod pokazany jak jest.
- Łączny czas: suma długości utworów, gdy wszystkie mają długość; gdy części brakuje – „ok. 48 min”
  (suma znanych, zaokrąglona); bez żadnej długości – brak.
- Edycja płyty: pola „Numer katalogowy” i „Kraj wydania” (tekst; kod MB w formularzu zamieniony na nazwę).
- Uzupełnianie (ekran „Uzupełnij dane”): nowa akcja „Numer katalogowy i kraj” dla płyt z MB, które mają `null`
  w którymś z pól (1 zapytanie/s jak reszta).

## Kopia zapasowa v5

- `favorite`, `catalogNumber`, `country` w albumie (opcjonalne). Kopie v1–v4 importują się jak dotąd (brak = nie ulubiona / null).

## Testy

- Migracja na prawdziwym SQLite (testDb), repozytorium (ulubione, zapis i odczyt pól), `mapRelease`/`mapCandidate`
  (numer katalogowy, kraj), filtr ulubionych, format łącznego czasu, nazwy krajów, kopia v5 i import v4,
  uzupełnianie numeru i kraju.
- Ręcznie w Expo Go: serduszko na ekranie płyty, filtr, edycja pól, dodanie płyty z MB.
