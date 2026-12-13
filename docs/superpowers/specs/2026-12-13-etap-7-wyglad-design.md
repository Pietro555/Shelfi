# Etap 7: wygląd, motywy i logo – projekt

## Po co

Aplikacja działa, ale wygląda surowo: kolory wpisane na sztywno w 17 plikach, napisy zamiast ikon,
domyślna ikona Expo. Seba chce, żeby Shelfi było **intuicyjne i przejrzyste, ładnie zrobione, ale nie przesadnie
ozdobione** – lekkie wizualnie, a jednocześnie nie surowe ani niedokończone.

## Cele

- Cztery motywy do wyboru: **Automatyczny** (jak system), **Jasny**, **Ciemny**, **Różowy** (jasny, pudrowy/mleczny róż).
  Wybór zapamiętany na telefonie, domyślnie Automatyczny.
- Spójny wygląd wszystkich ekranów z jednego zestawu tokenów (kolory, odstępy, zaokrąglenia, typografia).
- Logo „Półka” (wybrane przez Sebę 2026-12-13, propozycja 1) jako ikona aplikacji (w tym adaptacyjna Androida i monochromatyczna)
  i ekran startowy.
- Nawigacja ikonami zamiast napisów; ekran **Ustawienia** (wybór motywu, przejście do kopii zapasowej, wersja).

## Poza zakresem

- Ceny płyt (Seba wycofał pomysł 2026-12-13).
- Animacje poza domyślnymi przejściami, własne czcionki, zmiana układu funkcji (np. nowe filtry).
- Ikona zmieniająca się z motywem (Android tego nie wspiera bez sztuczek).

## Anty-cele

- Ozdobniki: gradienty, ciężkie cienie, ilustracje w tle, przesadne kolory.
- Nowe biblioteki UI/stylów (Seba: bez przesadzonych technologii).
- Elementy nieczytelne w którymkolwiek motywie (kontrast tekstu min. 4.5:1).

## Podejścia (wybrane: A, Seba 2026-12-13)

| | Podejście | Kompromis |
|---|---|---|
| **A** | **Własne tokeny motywów + `ThemeProvider` (kontekst) + `useTheme()`; wybór w `expo-sqlite/kv-store`; ikony `@expo/vector-icons`** | Trochę własnego kodu, zero bibliotek stylów; wszystko działa w Expo Go. |
| B | NativeWind / Unistyles | Mniej własnego kodu motywów, ale nowa zależność i przepisanie wszystkich stylów. |

## Ustalenia

- **Palety** (punkt wyjścia z propozycji logo, do dopracowania na ekranie):
  - Jasny: tło `#F7F8FA`, karty `#FFFFFF`, tekst `#1F2733`, drugorzędny `#5B6575`, akcent `#2F3B4C`, wyróżnienie `#5B7DB1`.
  - Ciemny: tło `#15181D`, karty `#1E232B`, tekst `#E8ECF2`, drugorzędny `#A3ACB9`, akcent `#8FB0E3`.
  - Różowy: tło `#F8E6EA`, karty `#FFF7F9`, tekst `#3E2530`, drugorzędny `#7A5A66`, akcent `#5A3440`, wyróżnienie `#D98BA0`.
- **Okładki** w każdym motywie w oryginalnych kolorach; zaokrąglone rogi, delikatny cień/obramowanie.
- **Pasek stanu i nawigacji Androida** dopasowane do motywu (jasne/ciemne ikony).
- **Półka:** w nagłówku ikony Skanuj, Dodaj, Ustawienia. Pole wyszukiwania i chipy w stylu motywu.
- **Ustawienia:** lista sekcji – „Wygląd” (4 opcje z podglądem koloru), „Kopia zapasowa” (dotychczasowy ekran), „O aplikacji” (wersja).
- **Ikona aplikacji:** logo Półka na jasnym tle (`#F7F8FA`); adaptacyjna Androida: pierwszy plan z logo w strefie bezpiecznej,
  tło jednolite; monochromatyczna z samego kształtu. PNG generowane ze źródła SVG zapisanego w repo (`assets/logo/`).
- Pliki ikon generuje skrypt z SVG (Playwright jest dostępny w chmurze), wynik commitujemy jako PNG.

## Zostawione wykonawcy

- Dokładne odcienie po sprawdzeniu kontrastu i zrzutach ekranów, skala odstępów i typografii.
- Dobór konkretnych ikon z `@expo/vector-icons` (Ionicons lub MaterialCommunityIcons).
- Kolejność migracji ekranów na tokeny.

## Testowanie

- Jest: rozwiązywanie motywu (`auto` + system → paleta), zapis/odczyt wyboru, ekran Ustawień (zmiana motywu).
- Zrzuty ekranów wersji web (`npm run web:preview` + Playwright) we wszystkich motywach – do przeglądu przez Sebę.
- Telefon: Expo Go (przełączanie motywów, pasek stanu). Ikona i ekran startowy widoczne dopiero w APK –
  sprawdzane przy wydaniu końcowym.
