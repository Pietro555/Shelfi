# Winyle (strony A/B/C/D, obroty) i format „Inne” – projekt

Data: 2026-12-14. Punkty 7 i 8 z listy Seby (fala 2).

## Cel

1. Winyl pokazuje utwory w stronach („Strona A”, „Strona B”…) zamiast „Płyta 1/2”, a w szczegółach obroty (33/45/78).
2. Wydania, które nie są CD ani winylem (cyfrowe, kasety, DVD itd.), zapisują się jako format **Inne** zamiast CD.

## Dane (migracja 0004, tylko dodane kolumny)

- `albums.format`: enum `CD | VINYL | OTHER` (enum Drizzle to tylko typ TS, SQLite nic nie sprawdza – istniejące dane bez zmian).
- `albums.speed` (integer, null): obroty winyla `33 | 45 | 78`; null = nie wiadomo. Dla CD/Inne zawsze null.
- `albums.speed_guessed` (integer 0/1): obroty zgadnięte z danych MusicBrainz (pokazujemy ostrzeżenie);
  wybór w formularzu zeruje flagę.
- `tracks.side` (text, null): strona winyla, jedna litera `A`–`Z`; null = brak (CD, Inne, stare winyle).

## MusicBrainz

- Format z nośników wydania (`media[].format`): jakikolwiek winyl → `VINYL`; jakikolwiek CD-podobny
  (CD, Enhanced CD, SACD, HDCD, SHM-CD, Blu-spec CD, CD-R itd.) → `CD`; w pozostałych przypadkach → `OTHER`.
  Płyta CD+DVD zostaje CD.
- Strona: z numeru utworu MB (`track.number`, dla winyli „A1”, „B3”, „C”) – litera na początku. Brak litery → null.
- Obroty: MB nie ma takiego pola, więc zgadujemy: „45 RPM”/„33⅓”/„78” w opisie wydania (disambiguation) lub nazwie nośnika
  → ta wartość; nośnik 7" → 45; inny winyl (LP, 12") → 33. Zawsze można poprawić w edycji. Zgadnięte obroty mają w szczegółach płyty małą uwagę
  „Obroty szacowane, mogą być nieprawidłowe” (zmiana Seby, 2026-12-14).
- Wyszukiwanie przy dodawaniu: chip „Inne (n)” obok „CD” i „Winyle” (podział wyników już to rozpoznaje).

## Ekrany

- **Szczegóły płyty**: dla winyla nagłówki „Strona A”, „Strona B”… (gdy utwory mają strony); bez stron jak dziś
  („Płyta 1/2” przy kilku płytach). W linii meta: „1979 · Label · Winyl · 33 obr./min”. Format „Inne” jako „Inne”.
- **Formularz (dodawanie ręczne / edycja)**: przełącznik formatu CD / Winyl / Inne. Dla winyla wybór obrotów
  (33 / 45 / 78 / nie wiem) obok koloru. Strony w polu utworów jako linie-nagłówki „Strona A”, „Strona B”
  (edycja winyla z MB je pokaże, więc przy zapisie strony się nie gubią). Przy okazji tak samo „Płyta 2” dla CD
  wielopłytowych – dziś edycja listy utworów spłaszcza je do jednej płyty.
- **Ilustracja płyty** dla „Inne”: bez płyty obok okładki (sama okładka).
- **Półka**: filtr formatu dostaje „Inne” (lista `ALBUM_FORMATS`), linia meta „· Inne”.
- **Statystyki**: trzeci licznik „Inne”. **Losowanie**: chip „Tylko inne”.
- **Uzupełnij dane płyt**: dodatkowo płyty z MB w formacie winyl bez stron dostają strony i obroty (to samo zapytanie
  do MB co dla gatunków). Formatu istniejących płyt (CD zapisanych dawniej zamiast „Inne”) nie zmieniamy
  automatycznie – poprawia się go w edycji płyty, żeby nie nadpisać czyjegoś wyboru.

## Kopia zapasowa

- Wersja 4: `format` może być `OTHER`, płyta ma `speed` i `speedGuessed`, utwór `side`. Import v1–v3 bez zmian (brak = null).
- Plik z nieznanym formatem (np. z nowszej wersji) nadal odrzucany jako uszkodzony; v5+ – „nowsza wersja Shelfi”.

## Poza zakresem

Rozmiar winyla (7"/10"/12"), liczba płyt w zestawie, widok grzbietów (pkt 12).

## Testy

TDD: mapRelease (format, strony, obroty), parseTracks/formatTracks z nagłówkami, repozytorium (zapis/odczyt side, speed),
kopia v4 + import v3, filtr/statystyki z „Inne”, fillMissingDetails dla stron, ekrany szczegółów i formularza.
