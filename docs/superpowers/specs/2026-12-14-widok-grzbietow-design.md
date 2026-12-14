# Widok półki z grzbietami płyt – projekt (2026-12-14)

## Cel
Drugi sposób wyglądu półki: płyty stoją grzbietami na deskach jak na prawdziwym regale.
Wybór w Ustawieniach, zapamiętany na telefonie.

## Ustawienia
- Sekcja „Wygląd”, nowa karta „Widok półki”: **Podstawowy** (okładki i lista, jak dziś) / **Półka z grzbietami**.
- Zapis w kv-store (`shelfi.shelfStyle`, jak gęstość i motyw), domyślnie „Podstawowy”.

## Wygląd grzbietu
- Pionowy pasek ~32 dp; napis obrócony o 90° (czytany z góry na dół): **Artysta** · Tytuł, ucięty wielokropkiem.
- Na dole skrót formatu: CD / LP / „—” dla Inne.
- Wysokość wg formatu: CD 190 dp, winyl 240 dp, Inne 190 dp. Grzbiety stoją na desce (dół wyrównany).
- Kolor z palety ~12 barw liczony z nazwy artysty: płyty jednego artysty mają ten sam kolor (jak seria).
  Paleta dobrana tak, żeby biały napis był czytelny; deska i tło z motywu (też różowy i ciemny).
- Dotknięcie grzbietu otwiera płytę (jak dziś). Czytnik ekranu: „Artysta – Tytuł”.

## Filtry, szukanie, sortowanie, A–Z
- Te same dane co w siatce: `filterShelf` (szukajka, format, gatunek, dekada, sortowanie) bez zmian.
- Widok „Artyści” zostaje listą jak dziś; przełącznik gęstości w nagłówku znika w widoku grzbietów.
- Indeks A–Z działa: wiersz = jedna deska, cel liczony jak w siatce (`letterTargets(keys, naDesce)`).

## Płynność
- `FlatList` desek (nie pojedynczych płyt), stała wysokość deski -> `getItemLayout`, bez mierzenia.
- Liczba grzbietów na desce z szerokości ekranu (ok. 10 na typowym telefonie).
- Grzbiet bez obrazków (sam kolor i tekst), więc przewijanie setek płyt jest lekkie.

## Kod
- `src/shelf/shelfStyle.ts` – typ, zapis/odczyt, hook `useShelfStyle` (wzór: `density.ts`).
- `src/shelf/spines.ts` – czysta logika: kolor z nazwy, wysokość wg formatu, podział na deski, wysokość deski.
- `src/shelf/components/ShelfSpines.tsx` – lista desek.
- Ekran półki wybiera `ShelfSpines` zamiast `ShelfGrid`/`ShelfList` przy stylu „Półka z grzbietami”.
- Testy: logika `spines.ts`, `shelfStyle.ts`, ekran półki (przełączenie stylu, dotknięcie grzbietu), Ustawienia.

## Poza zakresem (na później)
- Kolor grzbietu wyliczany z okładki (wymaga czytania pikseli; możliwe przez miniaturę 1×1 i zapis w bazie).
- Animacja „wysuwania” płyty z półki.
