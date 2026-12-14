# Grzbiety bez „(Beta)”: kolor z okładki i ręczna kolejność – projekt (krótki)

Data: 2026-12-14. Pkt 9 z listy po v1.3.1. Seba wybrał liczenie koloru przy zapisie okładki.

## Kolor grzbietu z okładki
- `expo-image-manipulator` (moduł Expo, jest w Expo Go) zmniejsza okładkę do 24×24 JPEG, `jpeg-js` (czysty JS) daje piksele.
- `pickSpineColor`: dominujący nasycony odcień (12 kubełków barwy, bez prawie białych i prawie czarnych pikseli);
  gdy kolorowych pikseli < 10% – średnia całej okładki.
- Napis biały albo prawie czarny wg kontrastu (WCAG), więc jasne okładki mają ciemny tekst.
- Kolumna `albums.spine_color`: null = do policzenia, '' = nie dało się (paleta wg artysty), `#rrggbb`.
- Liczone w tle (`useSpineColorFill`), gdy wybrany jest widok grzbietów; zapis paczkami po 25 płyt.
  Nowa okładka w edycji kasuje kolor, więc liczy się od nowa. Bez okładki – paleta wg artysty jak dotąd.

## Ręczna kolejność
- Sortowanie „Moja kolejność” (`compareManual`): płyty z miejscem wg miejsca, pozostałe za nimi wg artysty.
- Sortowanie półki jest zapamiętane (`shelfi.shelfSort`).
- Tryb zaznaczania → „Przesuń” → stuknięcie płyty, przed którą mają stanąć, albo „Na koniec”.
  Przełącza sortowanie na „Moja kolejność”. Bez przeciągania (wymagałoby bibliotek gestów).
- `moveAlbums` zapisuje miejsca 1..n (tylko zmienione wiersze) w jednej transakcji; nowe płyty trafiają na koniec,
  gdy kolejność jest już ustalona.

## Dane
- Migracja 0007: `shelf_order`, `spine_color`.
- Kopia v6: `shelfOrder`, `spineColor`. Starsze kopie się importują; przy scalaniu miejsca z kopii stają za płytami
  już ustawionymi. Zły kolor w kopii = do policzenia od nowa.
