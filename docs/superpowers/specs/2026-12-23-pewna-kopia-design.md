# Pewna kopia zapasowa

Data: 2026-12-23. Wybór właściciela: etap 1 z planu usprawnień oraz automatyczna kopia skrócona albo pełna.

## Po co

Kopia to jedyne zabezpieczenie kolekcji (dane są tylko w telefonie). Dotąd:
- przestawienie płyt i połączenie artystów nie liczyły się jako zmiana, więc automatyczna kopia je pomijała;
- urwany zapis zostawiał plik, który wyglądał jak dobra kopia, a rotacja mogła przez niego usunąć dobrą;
- import wczytywał cały plik do pamięci (500 płyt z dwoma obrazami po 80 kB to ok. 107 MB tekstu);
- „Zastąp” nie dało się cofnąć;
- zdjęcia okładek z aparatu trafiały do bazy i kopii w pełnym rozmiarze.

## Co się zmienia

- **Zmiany do kopii:** własna kolejność i łączenie artystów ustawiają `updatedAt` płyt.
- **Kontrola zapisu:** po zapisie sprawdzany jest rozmiar pliku i jego koniec; niepełny plik jest usuwany, a błąd
  zgłaszany. Kopia przerwana zamknięciem aplikacji jest zapamiętana (`shelfi.autoBackupPending`) i usuwana przy
  następnej.
- **Import płyta po płycie:** plik czytany po 512 KB, obrazy od razu do plików, półka zmieniana w jednej transakcji.
  Przed pytaniem „Scal / Zastąp” cały plik jest sprawdzany.
- **Kopia przed „Zastąp”:** pełna kopia obecnej półki w plikach aplikacji (jedna, ostatnia), karta „Poprzednia półka”
  z przywróceniem i usunięciem. Gdy nie da się jej zapisać (np. brak miejsca), półka nie jest zastępowana.
- **Rodzaj automatycznej kopii:** Pełna (domyślnie) albo Skrócona. Ręczna kopia jest zawsze pełna.
- **Zdjęcia z aparatu i galerii** są zmniejszane do 1000 px dłuższego boku.

## Kopia skrócona

Ma wszystkie dane płyt oraz obrazy, których nie da się pobrać ponownie: okładki płyt dodanych ręcznie, własne zdjęcia
okładek (plik `own-…`, a dla starszych plików JPEG większy niż 500 px z Cover Art Archive) i zdjęcia artystów bez
identyfikatora MusicBrainz. W razie wątpliwości obraz zostaje w kopii. Po imporcie resztę pobiera „Uzupełnij dane płyt”.
„Zastąp” ze skróconej kopii zachowuje obrazy, które są już w telefonie dla tych samych płyt i artystów.

Plik ma pole `images: "own"`, wersja formatu zostaje 6 (starsza aplikacja też go wczyta). Nazwa kończy się na
`-skrocona`. Rotacja liczy pełne i skrócone osobno, więc skrócona nigdy nie usunie pełnej.

## Podejścia

1. **Ten sam JSON czytany strumieniowo (wybrane):** stare kopie działają, bez nowych bibliotek; kosztem własnego
   podziału pliku na płyty (`albumSplitter.ts`).
2. ZIP z osobnymi obrazami: mniejszy plik, ale nowa zależność i dwa formaty do utrzymania.
3. Kopia przyrostowa: najmniejsze zapisy, ale odtworzenie zależy od wielu plików w folderze użytkownika.

## Niesprawdzone poza telefonem

Czytanie po kawałku z systemowego wyboru pliku, zapis i zmiana nazwy w folderze SAF, zużycie pamięci przy dużej kopii.
