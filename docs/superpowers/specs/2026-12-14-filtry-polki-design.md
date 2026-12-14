# Filtry, szukanie po utworze i indeks A–Z na półce

Data: 2026-12-14. Punkty 9, 10 i 11 z listy pomysłów po v1.2.1.

## 9. Zwijane filtry, gatunek i dekada

- Nad listą: szukajka, przełącznik Siatka / Artyści, przycisk „Filtry i sortowanie (N)” (N = filtry inne niż
  domyślne) i „Płyt: X”. Zwinięty panel pokazuje podsumowanie, np. „CD · rock · lata 90.”.
- Rozwinięty panel: Format (stała lista `ALBUM_FORMATS` w `src/shelf/albumMeta.ts`, nowy format = nowy wpis
  w `FORMAT_LABEL` i `FORMAT_FILTER_LABEL`), Gatunek (gatunki z kolekcji od najczęstszego, poziomo przewijany rząd,
  jeden wybór), Dekada (dekady z kolekcji i „Bez roku”), Sortowanie, „Wyczyść filtry”.
- Panel startuje zwinięty; filtry nie są zapamiętywane po zamknięciu aplikacji.

## 10. Szukanie po utworze

- Każde słowo zapytania musi być w tytule płyty, u artysty albo w jednym utworze. Płyta znaleziona przez utwór
  pokazuje „♪ tytuł utworu” (siatka i lista).
- `listShelf` zwraca `genres` i `trackTitles`; teksty do porównań liczone raz na pozycję (WeakMap w `filterShelf`).

## 11. Indeks A–Z

- Pasek „# A–Z” przy prawej krawędzi, od 12 pozycji na liście, przy sortowaniu po artyście lub tytule
  (w widoku Artyści tylko po artyście). Litery bez płyt wyszarzone, polskie litery bez ogonków, cyfry pod „#”.
- Stuknięcie lub przeciąganie przewija do pierwszej płyty litery (najbliższa następna, gdy litera pusta);
  w trakcie duża litera na środku.
- Listy mają wyliczone wysokości wierszy (`src/shelf/listLayout.ts`, z uwzględnieniem skali czcionki) i
  `getItemLayout`, więc skok jest dokładny także do niewyrenderowanych płyt. Bez nowych bibliotek.
