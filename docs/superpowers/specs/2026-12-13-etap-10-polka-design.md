# Etap 10: rok, widok kompaktowy, losowanie, statystyki – projekt

Zaakceptowany przez Sebę 2026-12-13. Wszystko offline, bez zmian schematu bazy i bez nowych zależności.

## Cel

Wygodniejsze przeglądanie rosnącej półki: rok widoczny od razu, gęstszy widok dla większej kolekcji,
podpowiedź „czego posłuchać” i statystyki kolekcji.

## Funkcje

1. **Rok przy płycie.** W siatce druga linia pod okładką: „Artysta · 1979”; bez roku sam artysta.
   Widok „Artyści” bez zmian (pojedyncza płyta już pokazuje rok i format).
2. **Widok kompaktowy.** Ikona w nagłówku półki przełącza gęstość: normalna (siatka 2 kolumny) /
   kompaktowa (lista wierszy: okładka 56 px, tytuł, „Artysta · rok · CD/Winyl”). Dotyczy widoku „Siatka” (w „Artyści” ikona jest ukryta);
   „Artyści” bez zmian. Wybór zapisany w `expo-sqlite/kv-store` (klucz `shelfi.density`), jak motyw.
3. **„Czego dziś posłuchać?”** Ikona kostki w nagłówku półki → ekran `/random`: wybór „Winyle i CD / Tylko winyle / Tylko CD”,
   duża okładka, tytuł, „Artysta · rok”, przyciski „Losuj jeszcze raz” i „Otwórz płytę”. Nie losuje tej samej
   płyty dwa razy pod rząd, gdy jest więcej niż jedna do wyboru. Brak płyt w formacie → komunikat.
   Poprawka po teście Seby (2026-12-13): ekran startuje bez wyniku, losowanie dopiero po „Losuj”; animacja
   ok. 2 s – okładki z puli przewijają się coraz wolniej (`src/random/spin.ts`), na końcu sprężynka i tytuł.
   Zmiana formatu czyści wynik.
4. **Statystyki.** Ekran `/stats`, wejście: Ustawienia → Dane → „Statystyki”. Liczba płyt i artystów, podział
   CD/winyle, 5 najczęstszych artystów (przy płytach kilku wykonawców liczy się każdy, z tabeli `album_artists`,
   ten sam artysta po nazwie jak w widoku „Artyści”;
   remis – alfabetycznie), dekady jako poziome paski („lata 70.”, dla 2000+ „lata 2000.”, „lata 2010.”) plus
   „bez roku”. Paski ze zwykłych `View`.

## Podejścia

- Kompaktowy jako trzeci chip widoku vs przełącznik gęstości w nagłówku – wybrany przełącznik (Seba mówił
  o przełączniku normalny/kompaktowy; zapamiętywany niezależnie od chwilowego filtra).
- Statystyki liczone w SQL (Drizzle) vs w JS z `listShelf` – liczby płyt/dekad/formatu w JS z listy (prościej,
  testowalne bez bazy), top artystów z `album_artists` przez osobną funkcję na `db` (rozbija współpracę).
- Wykresy: biblioteka vs zwykłe View – zwykłe View (bez przesadzonych technologii).

## Moduły

- `src/shelf/density.ts` – zapis/odczyt gęstości (wzór: `src/theme/themeStorage.ts`) + hook w ekranie.
- `src/random/pickRandom.ts` – czysta funkcja losująca (filtr formatu, bez powtórki, wstrzykiwany `random`).
- `src/stats/stats.ts` – `computeStats(items)`, `topArtists(db)`, `countArtists(db)`, `decadeLabel`. Artyści
  łączeni po nazwie (bez wielkości liter i diakrytyków), bo ręczne płyty tworzą osobne wiersze artystów bez mbid.
- `src/shelf/components/ShelfList.tsx` – lista kompaktowa.
- Ekrany: `src/app/random.tsx`, `src/app/stats.tsx`.

Nie ruszamy plików etapu 9 (`src/musicbrainz/`, `src/add/`, `src/app/add/`).
