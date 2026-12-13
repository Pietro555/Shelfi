# Etap 8: płyta wysuwana z okładki

Data: 2026-12-13. Zgłoszenie Seby (po etapie 7): po wejściu w album płyta wysuwa się z okładki; jeśli się da,
pokazać prawdziwy wygląd i kolor płyty, szczególnie winylowej.

## Cel i powód
Szczegóły albumu mają cieszyć oko jak wyjęcie płyty z półki: krótka, lekka animacja zamiast statycznej okładki.
Zgodnie z etapem 7: wykończone, ale bez przesady.

**Nie-cele:** odtwarzanie muzyki, kręcenie płyty w nieskończoność, ceny, nowe API z kluczami, rozpoznawanie
koloru ze zdjęcia. **Antycel:** animacja, która spowalnia otwieranie albumu albo przeszkadza w czytaniu.

## Wybrane podejście (Seba, 2026-12-13): „Zdjęcie płyty, gdy jest”
Rozważane: (1) zdjęcie płyty z Cover Art Archive z rysowaną płytą jako zapas – **wybrane**; (2) tylko rysowana
płyta z kolorem; (3) sama animacja bez kolorów. (1) daje prawdziwy wygląd tam, gdzie ktoś sfotografował płytę.

## Zachowanie
- **Animacja** (ekran albumu, raz przy wejściu): okładka jak dziś, płyta zaczyna schowana za okładką i w ok. 600 ms
  wysuwa się w prawo mniej więcej do połowy średnicy, obracając się (ok. 1/4 obrotu), z łagodnym wyhamowaniem.
  Całość mieści się w szerokości ekranu (okładka przesuwa się lekko w lewo). Ustawienie systemowe „ogranicz ruch”
  → płyta od razu w pozycji końcowej. Stuknięcie w płytę: ponowny krótki obrót (drobny bonus, bez pętli).
- **Wygląd płyty** (kolejność):
  1. Zdjęcie płyty (Cover Art Archive, obraz z typem `Medium`), przycięte do koła.
  2. Rysowana płyta wg formatu:
     - CD: srebrna z delikatnym tęczowym połyskiem, przezroczysty pierścień przy otworze, mała etykieta z okładki
       (lub kolor motywu, gdy brak okładki).
     - Winyl: kolor winylu, rowki (kilka subtelnych okręgów), etykieta środkowa = okładka przycięta do koła.
- **Kolor winylu**: pole „Kolor płyty” w edycji albumu (tylko dla winyli): czarny (domyślny), biały, czerwony,
  niebieski, zielony, żółty, pomarańczowy, fioletowy, różowy, przezroczysty, marmurkowy. Przy dodawaniu z
  MusicBrainz kolor podpowiada opis wydania (disambiguation, np. „red vinyl”, „clear”, „marbled”); zawsze można zmienić.
- **Pobieranie zdjęcia płyty**: przy dodaniu płyty z MusicBrainz (gdy jest internet) obok okładki; brak zdjęcia
  albo błąd sieci nie blokuje dodania. Dla płyt już na półce: przycisk „Pobierz brakujące zdjęcia płyt” obok
  istniejącego „Pobierz brakujące zdjęcia” artystów (ten sam raport z przyczyną błędu).
  Pliki lokalnie jak okładki; usuwane razem z albumem.

## Dane
- Tabela `albums`: nowe kolumny `disc_image_path` (tekst, null) i `disc_color` (tekst, null = domyślny dla formatu).
  Nowa migracja przez `npm run db:generate` (z `PRAGMA foreign_keys=OFF`, jak dotąd).
- Kopia zapasowa: wersja 2 z polami `discColor` i zdjęciem płyty (base64), import przyjmuje też wersję 1.

## Ograniczenia
- Tylko darmowe API bez kluczy (Cover Art Archive już używany). User-Agent Shelfi przy pobieraniu.
- Działa w Expo Go: Reanimated (już w zależnościach) lub wbudowane `Animated`; rysowanie przez
  `react-native-svg` (jest w Expo Go, instalacja przez `expo install`), bez innych bibliotek.
- Wszystkie trzy motywy; płyta wygląda tak samo w każdym (to obiekt fizyczny), zmienia się tylko tło.

## Zostawione wykonawcy
Dokładne krzywe i czasy animacji, wygląd rowków i połysku, mapowanie słów z opisu na kolory (angielskie
nazwy kolorów + clear/transparent/marbled/splatter), rozmiar zdjęcia z CAA (miniatura 500 px).
