# Przegląd techniczny: osierocone pliki i duża kolekcja (pkt 8, 2026-12-19)

## Stan dziś (sprawdzone w kodzie)

- **Pliki.** Usuwanie płyty, edycja okładki, scalanie artystów, import „zastąp” i podgląd płyty same kasują
  swoje pliki. Ekran Pamięć pokazuje „nieużywane pliki” (bez odwołania w bazie, starsze niż 24 h) i usuwa je
  na żądanie. Luki: (1) sprzątanie jest tylko ręczne, a osierocone pliki powstają głównie po przerwaniu
  aplikacji w trakcie pobierania; (2) odwrotny przypadek nie jest wykrywany: baza wskazuje plik, którego nie ma
  (pusta okładka na półce), a „Pobierz brakujące okładki” go nie naprawia, bo ścieżka nie jest pusta.
- **Wydajność, pomiar w Node na sztucznej kolekcji (12 utworów na płytę):**

  | operacja | 500 płyt | 2000 płyt |
  |---|---|---|
  | odczyt półki (`listShelf`) | 13 ms | 63 ms |
  | pierwsze wyszukiwanie (przygotowanie tekstów) | 28 ms | 115 ms |
  | kolejne wyszukiwania, filtry, grupowanie, grzbiety | ≤ 2 ms | ≤ 6 ms |
  | ekran statystyk (wszystkie zapytania) | 16 ms | 65 ms |

  Na telefonie (Hermes + expo-sqlite) spodziewam się kilka razy więcej, czyli 100–300 ms przy 500 płytach
  w trzech miejscach: powrót na półkę po zmianie, pierwsza litera w wyszukiwarce, otwarcie statystyk.
  Logika filtrów jest w porządku. Większe ryzyko to renderowanie: kafelki i grzbiety nie są `memo`,
  więc każde zaznaczenie przerysowuje wszystkie widoczne pozycje, a okładki 500 px dekodowane są do kafelków ~170 dp.

## Zmiany

### A. Porządek w plikach (mały PR, pierwszy)

1. **Automatyczne sprzątanie** nieużywanych plików starszych niż 24 h raz po starcie aplikacji (w tle, po
   kopii automatycznej, nie częściej niż raz na dobę). Te same zasady co przycisk w Pamięci.
2. **Brakujące pliki:** Pamięć pokazuje „Brakujące pliki: N” (ścieżka w bazie, pliku nie ma) z przyciskiem
   „Napraw”: ścieżki są czyszczone, więc „Pobierz brakujące okładki” pobierze je ponownie (płyty z MusicBrainz),
   a ręczne płyty pokażą zastępczy kafelek zamiast pustego miejsca.

### B. Duża kolekcja (drugi PR)

1. **Dane testowe tylko w Expo Go** (`__DEV__`, w APK ich nie ma): Ustawienia → „Narzędzia deweloperskie”:
   „Dodaj 500 płyt testowych” (różni artyści, gatunki, lata, CD/winyl, 12 utworów, każda z osobnym plikiem
   okładki z kolorowego wzoru) i „Usuń dane testowe” (rozpoznawane po znaczniku `test-` w mbid, razem z plikami).
   Tam też „Pomiar”: czasy odczytu półki, wyszukiwania i statystyk zmierzone na Twoim telefonie.
2. **Półka:** kafelki siatki, wiersze listy i grzbiety jako komponenty `memo` ze stałymi funkcjami,
   strojenie `FlatList` (`initialNumToRender`, `windowSize`, `removeClippedSubviews` na Androidzie),
   okładki z `resizeMethod="resize"` (dekodowanie do rozmiaru kafelka).
3. **Wyszukiwanie:** `useDeferredValue` dla zapytania (pisanie nie czeka na filtrowanie) i przygotowanie
   tekstów do szukania w tle zaraz po wczytaniu półki, zamiast przy pierwszej literze.
4. **Statystyki:** ekran otwiera się od razu, liczby liczone po animacji przejścia; bez wczytywania wszystkich
   utworów tylko po to, by policzyć płyty.
5. **Odczyt półki:** jeśli pomiar na telefonie pokaże, że to nadal wąskie gardło – tytuły utworów jednym
   prostym zapytaniem zamiast zapytania relacyjnego Drizzle (zmierzę oba warianty, zostawię szybszy).

Poza zakresem: zmiana biblioteki list (FlashList) czy obrazów (expo-image) – tylko gdy pomiar na telefonie
pokaże, że powyższe nie wystarcza. Nie ruszam szczegółów płyty, skanera ani dźwięków (równoległy wątek).

## Testy

TDD dla logiki (sprzątanie, brakujące pliki, generator i usuwanie danych testowych, statystyki bez utworów).
Test wydajności w Jest na 2000 płyt z progiem czasu jako bezpiecznik przed regresją. Płynność przewijania
sprawdza Seba w Expo Go na 500 płytach testowych.

## Wykonanie (2026-12-19)

- A: PR 41 (sprzątanie, brakujące pliki). Przy okazji: `saveCoverFromDevice` wołało asynchroniczne w SDK 58
  `File.copy` bez czekania – teraz `copySync` (trafiło do PR B, bo PR 41 scalono wcześniej).
- B: `resizeMethod` pominięte – domyślne `auto` na Androidzie już zmniejsza JPEG większe od widoku.
  `removeClippedSubviews` jest domyślnie włączone na Androidzie. Odczyt półki: proste zapytania bez składania
  są w Node ~2x szybsze od relacyjnego (13 vs 27 ms na 1000 płyt) – zmiana czeka na pomiar na telefonie.
