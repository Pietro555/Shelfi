# Okładka na pełnym ekranie – projekt

Data: 2026-12-30. Punkt F3 z listy po v1.5.1 (wybrany przez Sebę).

## Działanie

- Stuknięcie okładki na ekranie płyty (także w podglądzie przed dodaniem) otwiera ją na czarnym tle na całym ekranie.
  Zdjęcie widać w całości, bez przycięcia do kwadratu. Zastępczy kafelek bez okładki się nie otwiera.
- Szczypanie powiększa do 5× wokół palców, przesuwanie działa po powiększeniu i zatrzymuje się na krawędzi obrazu.
- Dwukrotne stuknięcie powiększa 2,5× w tym miejscu, kolejne wraca do całości.
- Zamykanie: krzyżyk albo „wstecz” systemu. Odsłuch fragmentu gra dalej.
- „Ogranicz ruch” w systemie: bez animacji otwarcia i powiększania.

## Podejścia

1. **`Modal` i zdarzenia dotyku z React Native (wybrane).** Bez nowych zależności i zmian w budowaniu APK, a działa
   też w Expo Go i na web. Obliczenia to czyste funkcje (`src/covers/zoom.ts`). Ruch liczy wątek JS, co przy jednym
   obrazie powinno wystarczyć.
2. `react-native-gesture-handler` + Reanimated: ruch w wątku UI, ale trzy nowe bezpośrednie zależności dla jednego
   ekranu. Do rozważenia, jeśli podejście 1 będzie się zacinać na telefonie.
3. `ScrollView` z `maximumZoomScale`: powiększanie działa tylko na iOS.

## Ograniczenie

Okładki z internetu są zapisane w rozmiarze 500 px (zdjęcia użytkownika: 1000 px), więc przy dużym powiększeniu są
nieostre. Pobieranie większych okładek jest poza zakresem.
