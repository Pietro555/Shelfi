<p align="center">
  <img src="assets/icon.png" alt="Logo Shelfi" width="120">
</p>

# Shelfi

Wirtualna półka na płyty CD i winylowe na telefon z Androidem. Kolekcja jest zapisana tylko w telefonie,
bez konta i bez serwera, więc przeglądasz ją także offline.

## Funkcje

### Dodawanie płyt
- **Skaner kodów kreskowych** – aparat z latarką i zoomem, wibracja po odczycie. Gdy płyta już jest na półce,
  aplikacja mówi to od razu, także bez internetu.
- **Ostrzeżenie o braku internetu** – wyszukiwarka, skaner i lista skanów mówią o tym przed szukaniem, a „Szukaj”
  nie czeka wtedy na nieudane próby połączenia. Kody ze skanu seryjnego zostają na liście do ponowienia.
- **Skan seryjny** – zeskanuj kilka płyt pod rząd, a potem dodaj z listy wszystkie znalezione naraz. Gdy
  MusicBrainz jest chwilowo przeciążony, aplikacja odczeka i sama ponowi wyszukanie. Płyty trafiają na półkę od razu
  z okładką, a gatunki, linki i opisy dochodzą w tle. Lista przetrwa zamknięcie aplikacji.
- **Wyszukiwanie w MusicBrainz** po tytule i artyście – wyniki według trafności, wybór nośnika (CD, winyl, inne).
- **Ręczne dodanie** płyty spoza bazy, z okładką z galerii i kodem kreskowym, po którym skaner ją później rozpozna.
  Ręcznie wpisanego artystę można połączyć z artystą z MusicBrainz.
- **Ostrzeżenie o duplikatach** – informacja, że masz już ten album (także w innym wydaniu lub na innym nośniku).

### Płyta
- **Formaty**: CD, winyl i „Inne” (np. kaseta).
- **Szczegóły** – okładka, lista utworów z czasami i łącznym czasem płyty, gatunki, numer katalogowy, kraj wydania,
  kod kreskowy, opis i zdjęcie artysty z Wikipedii. Na składankach także wykonawca każdego utworu.
- **Okładka na pełnym ekranie** – po stuknięciu okładki; powiększanie dwoma palcami lub dwukrotnym stuknięciem.
- **Winyle** – utwory podzielone na strony (A, B, C, D…) i płyty, obroty 33/45/78 (podpowiadane z opisu wydania,
  z oznaczeniem, gdy są szacowane), kolor winylu.
- **Płyta wysuwana z okładki** – animacja po wejściu w album; zdjęcie płyty z Cover Art Archive albo rysowana płyta
  (CD lub winyl w wybranym kolorze).
- **Ulubione** – serduszko przy płycie i filtr „Tylko ulubione”.
- **Odsłuch 30 s** – przycisk ▶ przy utworach i pasek odtwarzacza; fragmenty z Deezera (po kodzie kreskowym,
  artyście i tytule albo liście utworów płyty), także w podglądzie przed dodaniem. Suwak postępu przewija fragment; po fragmencie gra
  następny utwór. Gra także przy telefonie w trybie cichym lub na wibracji.
- **Posłuchaj** – przyciski Spotify i YouTube Music.
- **Sprawdź cenę** – wyszukiwanie płyty w sklepach (Empik, Winylownia dla winyli, Discogs po kodzie kreskowym).

### Półka
- **Widoki**: siatka okładek, lista kompaktowa, według artystów albo **półka z grzbietami** (pudełka CD i okładki
  winyli, kolor grzbietu wyliczany z okładki). Wybór w Ustawieniach.
- **Szukanie** po tytule, artyście, tytule i wykonawcy utworu, odporne na literówki i brak polskich znaków.
- **Filtry i sortowanie** w zwijanym panelu: nośnik, gatunek, dekada, ulubione; sortowanie po artyście, tytule, roku,
  dacie dodania albo **„Moja kolejność”** (płyty ustawiane ręcznie). Indeks A–Z przy prawej krawędzi.
  Artyści z MusicBrainz są ułożeni po nazwisku i bez „The” (Neil Young pod Y, The Beatles pod B).
- **Zaznaczanie wielu płyt** – zmiana nośnika i gatunków, przesuwanie na półce i usuwanie kilku płyt naraz.
- **Cofnij usunięcie** – przez kilka sekund po usunięciu jednej lub wielu płyt można je przywrócić razem z obrazami.
- **Ekran artysty** – dyskografia z MusicBrainz z zaznaczeniem płyt z półki, filtr „Brakuje” i dodawanie
  brakującego albumu. Wspólna płyta, np. „Queen & David Bowie”, jest u każdego ze swoich artystów.
- **Losowanie** – „Czego dziś posłuchać?”, z filtrem nośnika.
- **Statystyki** – liczba płyt i artystów, nośniki, dekady, najczęstsi artyści, gatunki, wytwórnie i przyrost
  kolekcji w kolejnych miesiącach.

### Dane i ustawienia
- **Kopia zapasowa** – cała kolekcja z okładkami w jednym pliku JSON (zapis w folderze lub udostępnienie),
  przeniesienie na inny telefon („Scal” lub „Zastąp”), opcjonalne przypomnienie o kopii. Po „Zastąp” można wrócić do
  poprzedniej półki.
- **Automatyczna kopia** – do wybranego folderu po starcie i przy wyjściu z aplikacji, z limitem starszych kopii.
  Pełna albo skrócona: mniejsza, bez obrazów, które da się ponownie pobrać z internetu.
  Gdy kopia się nie uda, na półce pojawia się pasek z przyczyną.
- **Uzupełnij dane płyt** – jednym przyciskiem dociągnięcie brakujących okładek, zdjęć, gatunków, linków do odsłuchu,
  stron i obrotów winyli, numerów katalogowych, krajów wydania i wykonawców utworów na składankach.
  Po chwilowym błędzie sieci pobieranie obrazów jest ponawiane.
- **Pamięć** – ile miejsca zajmują dane Shelfi i zwalnianie go według kategorii.
- **Bezpieczna aktualizacja bazy** – przed migracją aplikacja robi kopię pliku bazy.
- **Aktualizacje** – raz na dobę sprawdzenie, czy w GitHub Releases jest nowsza wersja; pobranie i instalacja
  z poziomu aplikacji.
- **Co nowego** – po aktualizacji okno z opisem zmian w nowej wersji (także z Ustawień → O aplikacji).
- **Tryb offline** – przełącznik w Ustawieniach (Internet): aplikacja nie łączy się z internetem, nawet gdy telefon
  ma połączenie; półka, wyszukiwanie w kolekcji i kopie zapasowe działają dalej.
- **Ekran błędu** – większość błędów nie zamyka aplikacji: widać treść błędu, przycisk powrotu lub ponowienia i logi.
- **Logi i narzędzia deweloperskie** – po 7 stuknięciach w numer wersji (Ustawienia → O aplikacji) pojawiają się
  „Narzędzia deweloperskie” z dziennikiem aplikacji (zapytania, błędy, np. odtwarzacza), który można skopiować
  albo udostępnić przy zgłaszaniu błędu.
- **Wygląd** – motyw automatyczny (jak system), jasny, ciemny i różowy.
- **Dźwięki** – sygnał po odczycie kodu, a do wyboru także stuknięcie po dodaniu płyty, szelest papierowej koperty
  przy wysuwaniu płyty i tykanie losowania. Grają razem z muzyką z innej aplikacji, bez jej zatrzymywania.
  Tryb cichy i wibracje telefonu ich nie wyciszają: głośność ustawia się klawiszami głośności (multimedia),
  a dźwięki wyłącza w Ustawieniach.

## Prywatność

Shelfi nie ma konta, reklam ani analityki i nie wysyła nigdzie Twojej kolekcji. Aplikacja łączy się tylko z
MusicBrainz, Cover Art Archive, Wikidata i Wikipedią (dane o płytach i artystach), z Deezerem (wyszukanie
fragmentów utworów po otwarciu płyty; wysyłany jest tylko kod kreskowy, artysta, tytuł płyty
i tytuły utworów) oraz z GitHubem
(sprawdzenie i pobranie nowej wersji, opis zmian). Tryb offline w Ustawieniach wyłącza wszystkie te połączenia.
Logi zostają w telefonie (bez parametrów zapytań) i wychodzą z niego tylko wtedy, gdy sam je udostępnisz. Przyciski „Posłuchaj” (Spotify, YouTube Music) i „Sprawdź cenę” (Empik, Winylownia,
Discogs) otwierają te serwisy dopiero po stuknięciu.

## Instalacja

Gotowy plik `shelfi-X.Y.Z.apk` jest w zakładce [**Releases**](https://github.com/Pietro555/Shelfi/releases/latest)
repozytorium. Po pobraniu na telefon trzeba zezwolić na instalację z tego źródła. Kolejne wersje instalują się jako aktualizacja z zachowaniem danych;
aplikacja sama informuje, gdy pojawi się nowsze wydanie, i może je pobrać oraz zainstalować. Wymagany telefon
z 64-bitowym Androidem (praktycznie każdy współczesny).

## Dla programisty

Stack: Expo SDK 58, React Native, TypeScript, Expo Router, expo-sqlite + Drizzle ORM, expo-camera,
react-native-svg, Jest + React Native Testing Library. Wymagany Node 24 LTS (`.nvmrc`). APK budowany w GitHub Actions
tylko dla `arm64-v8a`.

```bash
npm ci
npm start              # serwer deweloperski, aplikacja w Expo Go (skan kodu QR)
npm test               # testy
npm run typecheck      # TypeScript
npm run lint           # ESLint
npm run web:preview    # wersja web pod http://localhost:8081
```

- Opis projektu i decyzje: [docs/superpowers/specs/](docs/superpowers/specs/), plany etapów: [docs/superpowers/plans/](docs/superpowers/plans/).
- Zasady pracy w repozytorium: [CLAUDE.md](CLAUDE.md).
- Budowanie i wydawanie APK (GitHub Actions, klucz podpisu): [docs/wydanie.md](docs/wydanie.md).

## Źródła danych

- [MusicBrainz](https://musicbrainz.org) – dane o wydaniach (CC0).
- [Cover Art Archive](https://coverartarchive.org) – okładki i zdjęcia płyt (prawa należą do ich właścicieli).
- [Wikidata](https://www.wikidata.org) – powiązanie artysty z artykułem w Wikipedii (CC0).
- [Deezer](https://www.deezer.com) – 30-sekundowe fragmenty utworów, odtwarzane bez zapisywania (prawa należą do ich
  właścicieli).
- [Wikipedia](https://www.wikipedia.org) i [Wikimedia Commons](https://commons.wikimedia.org) – opisy i zdjęcia
  artystów (CC BY-SA i licencje wskazane przy plikach).

Aplikacja korzysta wyłącznie z darmowych API bez kluczy.

## Biblioteki, ikony i znaki towarowe

- Biblioteki open source (m.in. React Native, Expo, Drizzle ORM, react-native-svg, jpeg-js) podlegają własnym
  licencjom, dołączonym do ich pakietów.
- Ikony pochodzą z zestawów dołączonych do `@expo/vector-icons` (Ionicons, Font Awesome, Material Design Icons),
  na ich licencjach. Znak Discogs pochodzi z [Simple Icons](https://simpleicons.org) (CC0).
- Nazwy i logo Spotify, YouTube, Deezer, Discogs, Empik i Winylownia należą do ich właścicieli. Shelfi nie jest z nimi
  powiązane; przyciski tylko otwierają ich strony.

## Licencja

© 2026 Sebastian Pietrowcow. Wszelkie prawa zastrzeżone. Kod jest publiczny do wglądu, ale nie jest open source: możesz
pobrać APK z Releases i używać go prywatnie, bez kopiowania i rozpowszechniania. Szczegóły w pliku [LICENSE](LICENSE).
