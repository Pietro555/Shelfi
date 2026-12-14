# Zaznaczanie wielu płyt na półce – projekt

Data: 2026-12-14. Punkt 10 z listy po v1.3.1 (wątek E). Bez migracji, bez zmian w kopii zapasowej.

## Cel

Zaznaczyć kilka płyt na półce i zrobić z nimi naraz: zmianę formatu, zmianę gatunków, usunięcie.

## Wejście i wyjście z trybu zaznaczania

- **Długie przytrzymanie** płyty włącza tryb i zaznacza tę płytę. Działa we wszystkich widokach:
  siatka, lista kompaktowa, półka z grzbietami i widok „Artyści” (wiersz płyty i miniatury na karcie artysty).
- W trybie zaznaczania stuknięcie przełącza zaznaczenie zamiast otwierać płytę (stuknięcie w artystę nic nie robi).
- Zaznaczona płyta: okładka/grzbiet z akcentową ramką i znaczkiem ✓ (grzbiet: podniesiony o kilka px + ramka).
- Wyjście: ✕ w nagłówku, przycisk „Wstecz” Androida albo odznaczenie ostatniej płyty. Po akcji tryb się kończy.
- Nagłówek w trybie: „Zaznaczono: N” oraz ikony „Zaznacz wszystkie” (widoczne po filtrach) i ✕.
  Wyszukiwanie i filtry działają dalej; zaznaczenie przeżywa zmianę filtrów, płyty usunięte z bazy wypadają z niego.

## Pasek akcji (na dole, nad paskiem nawigacji – `useBottomPadding`)

1. **Format** – wybór CD / Winyl / Inne (proste okno). Zmiana na CD lub Inne kasuje obroty, kolor płyty
   i strony utworów – tak samo jak zapis formularza edycji. Zmiana na Winyl: obroty „nie wiem”, strony bez zmian.
   Płyty, które już mają ten format, pomijamy.
2. **Gatunek** – okno z polem „rock, pop” i trzema akcjami:
   - „Dodaj” – dopisuje gatunki (bez powtórzeń, nadal maks. 3; płyty z kompletem 3 pomijamy i mówimy ile),
   - „Zastąp” – ustawia dokładnie te gatunki (puste pole = brak gatunków),
   - lista gatunków występujących w zaznaczonych płytach jako chipy „✕ rock” – stuknięcie usuwa gatunek z tych płyt.
3. **Usuń** – potwierdzenie „Usunąć 5 płyt z półki?” (Anuluj / Usuń), potem `deleteAlbum` płyta po płycie
   i kasowanie plików (okładka, zdjęcie płyty, zdjęcia osieroconych artystów) jak na ekranie płyty.

Wynik akcji: `ActionMessage` nad listą („Zmieniono format 4 płyt”, „Dodano gatunek do 3 płyt, 1 ma już 3 gatunki”,
„Usunięto 5 płyt”), znika przy następnej akcji lub zmianie zaznaczenia.

## Kod

- `src/selection/useSelection.ts` – stan zaznaczenia (Set id, toggle, selectAll, clear, prune do istniejących).
- `src/shelf/bulkEdit.ts` (+ testy): `setAlbumsFormat(db, ids, format)`, `changeAlbumsGenres(db, ids, change)`
  w jednej transakcji, zwracają liczbę zmienionych/pominiętych; czysta funkcja `applyGenreChange`.
  Usuwanie: istniejące `deleteAlbum` w pętli.
- Komponenty półki dostają `selected?: Set<string>` i `onLongPress`; `ShelfSelectionBar` + okna formatu i gatunku
  w `src/shelf/components/`. Półka odświeża się sama (licznik zmian bazy).
- Testy: logika TDD, ekran półki (przytrzymanie → zaznaczenie → akcja) w `src/__tests__/`.

## Poza zakresem

Zmiana artysty, roku czy wytwórni grupowo, przenoszenie zaznaczenia między ekranami, eksport zaznaczonych.
