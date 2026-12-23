# Szybsze dodawanie wielu płyt (etap 2 usprawnień po v1.4.1)

## Problem
Każda płyta z listy skanów czekała na 4 zapytania do MusicBrainz (wydanie, gatunki, linki, artysta), a limit to
1 zapytanie na sekundę: 20 płyt trwało co najmniej 87 s. Lista skanów była tylko w pamięci, a „Uzupełnij dane płyt”
miało 6 osobnych przycisków.

## Rozwiązanie
- **Na półkę od razu**: `addFoundItems` pobiera wydanie i okładkę (1 zapytanie MusicBrainz na płytę), zapisuje płytę
  i dopisuje ją do kolejki. 20 płyt: ok. 21 s limitu (`src/batch/__tests__/addSpeed.test.ts`).
- **Kolejka w tle** (`src/enrich/extrasQueue.ts`, klucz `shelfi.extrasQueue`): zdjęcie płyty, gatunki, linki, opis
  i zdjęcie artysty, a okładka tylko, gdy nie udała się przy dodawaniu. Stan zapisuje się po każdym kroku.
  - dwa równoległe tory: obrazy płyty (okładka, zdjęcie płyty) i reszta (artyści, gatunki, linki), więc wolny serwer
    okładek nie wstrzymuje zdjęć artystów i odwrotnie,
  - brak połączenia: przerwa toru od 3 s rosnąca do 30 s, próby się nie liczą; powrót do aplikacji próbuje od razu,
  - przeciążony serwer (5xx, 429, przekroczony czas): krok wraca od 10 s do 30 s później, do 10 prób, a pozostałe idą dalej,
  - tryb offline: czeka na jego wyłączenie,
  - inny błąd: po 3 próbach krok jest porzucany (zostaje „Uzupełnij wszystko”),
  - „brak obrazu” to tylko 404; każdy inny błąd pobierania jest ponawiany i trafia do logów (`obrazy`, `uzupełnianie`),
  - uzupełniane są tylko puste pola, więc edycja użytkownika nie ginie; nowe dane zmieniają `updated_at`, żeby
    automatyczna kopia objęła także je.
- **Priorytet zapytań**: `musicBrainz.background` ma te same metody co klient, ale jego zapytania ruszają dopiero, gdy
  nie czeka żadne zwykłe. Limit 1/s i wspólna przerwa po 503 bez zmian.
- **Lista skanów** (klucz `shelfi.batch`): zapis po każdej zmianie; po starcie przerwane wyszukiwania ruszają same,
  dodane płyty znikają, przerwane dodawanie wraca do „Znaleziono”. Wejście: „Dodaj płytę” → „Lista skanów (N)”.
  Po 503 kod szuka się ponownie co 10 s (do 4 razy, wcześniej 2 razy co 30 s).
  „Ponów nieudane (N)” ponawia wszystkie błędy naraz.
- **„Uzupełnij wszystko”** (`src/enrich/fillAll.ts`): jeden przebieg zamiast 6 przycisków, z postępem, przerwaniem
  i podsumowaniem; trwa po wyjściu z ekranu. To samo wydanie pobiera raz.
- **Otwarty ekran płyty i artysty** odświeża się sam, gdy dane dojdą w tle (`src/db/useDbRefresh.ts`).

Bez migracji bazy i bez zmian formatu kopii: kolejka i lista są w `expo-sqlite/kv-store`.

## Poza zakresem
Podgląd pojedynczej płyty działa jak dotąd (dodatki pobierają się podczas oglądania).
