# Etap 9: błąd po skanie i szybszy podgląd płyty

Data: 2026-12-13. Punkty 10 i 11 z listy założeń Seby po v1.1.0.

## Po co

- **10.** Po zeskanowaniu kodu czasem pojawia się „Nie udało się połączyć z MusicBrainz”, a ponowne „Szukaj”
  od razu znajduje płytę. Przyczyny nie da się odtworzyć w chmurze (brak dostępu do MusicBrainz). Kod skanera
  i powrotu do „Dodaj” jest poprawny: `dismissTo` (POP_TO) aktualizuje parametry tej samej instancji ekranu,
  więc nie ma dwóch równoległych wyszukiwań.
- **11.** Dodawanie płyty trwa za długo. Dziś `prepareAlbum` robi wszystko po kolei i podgląd czeka na ostatni
  element: wydanie z MusicBrainz → dla każdego artysty opis (MusicBrainz url-rels → Wikidata → Wikipedia)
  i zdjęcie → dopiero potem okładka i zdjęcie płyty (równolegle). Każdy artysta to też kolejne zapytanie
  do MusicBrainz w kolejce 1/s.

## Cele

1. **Diagnoza błędu po skanie.** Gdy wszystkie próby zapytania do MusicBrainz zawiodą, komunikat podaje powód
   każdej próby (np. `próba 1: Network request failed; próba 2: HTTP 503; próba 3: …`), a nie tylko ostatniej.
   Właściwą poprawkę robimy po zdobyciu tekstu błędu od Seby (osobny commit w tym etapie albo kolejny PR).
2. **Podgląd od razu.** Ekran podglądu pokazuje płytę zaraz po pobraniu wydania z MusicBrainz (tytuł, artysta,
   rok, wytwórnia, utwory). Okładka, zdjęcie płyty i opisy/zdjęcia artystów doładowują się w tle i pojawiają
   na miejscu, każde osobno, gdy dotrze.
3. **Równolegle.** Okładka, zdjęcie płyty i opisy artystów startują jednocześnie, zaraz po pobraniu wydania.
   Opisy kilku artystów też idą równolegle (zapytania do MusicBrainz i tak ustawia w kolejce klient).
4. **Znani artyści bez pobierania.** Jeśli artysta (po `mbid`) jest już w bazie i ma opis, bierzemy opis,
   źródło i zdjęcie z bazy; nie pytamy MusicBrainz, Wikidata ani Wikipedii.

## Nie-cele

- Bez zmian w wyglądzie ekranu poza podglądem doładowania; bez nowych bibliotek.
- Bez pamięci podręcznej odpowiedzi API między uruchomieniami.
- Bez zmian w skanerze i limicie 1 zapytanie/s.

## Zachowanie podglądu

- Do czasu pobrania wydania: jak dziś („Pobieram szczegóły płyty…”); błąd wydania jak dziś (z pełniejszym
  powodem z celu 1).
- Gdy doładowanie trwa, pod danymi płyty widać jedną linię „Pobieram okładkę i opis artysty…” z małym kółkiem.
  Znika, gdy skończy się ostatni element (sukcesem albo bez wyniku; brak okładki czy opisu to nie błąd).
- „Dodaj na półkę” naciśnięte w trakcie doładowania: przycisk zmienia się w „Kończę pobieranie…” (nieaktywny),
  a płyta dodaje się sama, gdy doładowanie się skończy. Żaden element nie czeka dłużej niż obecne limity czasu
  (CAA 8 s, Wikipedia 10 s na zapytanie), więc dodanie nie zawiśnie.
- Animacja płyty startuje jak dziś przy wejściu; okładka i zdjęcie płyty, które przyjdą później, podmieniają się
  w miejscu bez ponownej animacji.

## Pliki podglądu (sprzątanie)

Dziś sprzątanie liczy pliki z gotowego albumu i kasuje je przy wyjściu bez dodania. Przy doładowaniu to nie
wystarcza, a stary mechanizm (efekt zależny od ścieżek) skasowałby wcześniejsze pliki przy każdej zmianie.
Nowe zasady:

- Ekran podglądu zapisuje w jednym miejscu każdy plik, który **sam pobrał** (okładka, zdjęcie płyty, zdjęcia
  artystów). Zdjęcie znanego artysty wzięte z bazy NIE jest plikiem podglądu i nigdy nie jest kasowane.
- Wyjście bez dodania kasuje wszystkie zapisane pliki podglądu.
- Plik, który dotrze **po** wyjściu z ekranu (pobieranie trwało dłużej), jest kasowany od razu po dotarciu.
- Po dodaniu nic nie jest kasowane.

## Podejścia (rozważone)

- **A. Szybsze pobieranie, wygląd bez zmian:** równolegle + znani artyści; podgląd nadal czeka na wszystko.
- **B. A + podgląd od razu z doładowaniem** – **WYBRANE przez Sebę (2026-12-13)**: najbardziej odczuwalny zysk
  (podgląd po ok. 1–2 s zamiast kilku), kosztem zmian w ekranie podglądu i sprzątaniu plików.

## Decyzje Claude (do sprawdzenia przy czytaniu)

- Logika doładowania jako funkcje w `src/add/` (testowalne bez ekranu) + hook ekranu; odczyt znanego artysty
  z bazy też w `src/add/` (nie w `src/shelf/repository.ts`, równolegle trwa etap 10); `prepareAlbum` zostaje
  rozbite na „wydanie” i „dodatki”.
- Znany artysta = jest w bazie po `mbid` i ma niepusty `bio`. Artysta w bazie bez opisu jest pobierany jak nowy.
- Zdjęcie znanego artysty bez pliku (`imagePath` puste) nie jest dociągane w podglądzie (od tego jest
  „Pobierz brakujące zdjęcia” w kopii zapasowej).

## Co zostaje wykonawcy

Nazwy funkcji i hooka, kształt stanu doładowania, teksty testów.
