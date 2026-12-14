<p align="center">
  <img src="assets/icon.png" alt="Logo Shelfi" width="120">
</p>

# Shelfi

Wirtualna półka na płyty CD i winylowe na telefon z Androidem. Kolekcja jest zapisana tylko w telefonie,
bez konta i bez serwera, więc przeglądasz ją także offline.

## Funkcje

- **Dodawanie płyt** – skan kodu kreskowego aparatem, wyszukiwanie po tytule i artyście w MusicBrainz
  (wyniki według trafności, filtr CD/winyle) albo ręczne wpisanie płyty spoza bazy.
- **Skan seryjny** – zeskanuj kilka płyt pod rząd, a potem dodaj z listy wszystkie znalezione naraz.
- **Szczegóły płyty** – okładka, lista utworów z czasami, gatunki, linki „Posłuchaj” (Spotify, YouTube Music),
  opis i zdjęcie artysty z Wikipedii.
- **Ekran artysty** – dyskografia z MusicBrainz z zaznaczeniem płyt z półki i filtrem „Brakuje”.
- **Płyta wysuwana z okładki** – animacja po wejściu w album; zdjęcie płyty z Cover Art Archive albo rysowana
  płyta (CD lub winyl w wybranym kolorze).
- **Półka** – siatka okładek, widok kompaktowy (lista) albo widok według artystów, wyszukiwanie (także po tytule
  utworu), zwijany panel filtrów (format, gatunek, dekada) i sortowania, indeks A–Z przy prawej krawędzi.
- **Losowanie** – płyta wybrana losowo z kolekcji, gdy nie wiesz, czego posłuchać.
- **Statystyki** – liczba płyt i artystów, podział na formaty i dekady, najczęstsi artyści.
- **Uzupełnij dane płyt** – dociągnięcie brakujących okładek, zdjęć, gatunków i linków do odsłuchu dla płyt z półki.
- **Kopia zapasowa** – cała kolekcja z okładkami w jednym pliku (zapis w folderze lub udostępnienie),
  przeniesienie na inny telefon, automatyczna kopia do wybranego folderu (z limitem starszych kopii)
  i opcjonalne przypomnienie o zrobieniu kopii.
- **Pamięć** – ile miejsca zajmują dane Shelfi i zwalnianie go według kategorii.
- **Aktualizacje** – raz na dobę sprawdzenie, czy w GitHub Releases jest nowsza wersja; pobranie i instalacja
  z poziomu aplikacji.
- **Wygląd** – motyw automatyczny (jak system), jasny, ciemny i różowy.

## Prywatność

Shelfi nie ma konta, reklam ani analityki i nie wysyła nigdzie Twojej kolekcji. Aplikacja łączy się tylko z
MusicBrainz, Cover Art Archive, Wikidata i Wikipedią (dane o płytach i artystach) oraz z GitHubem (sprawdzenie nowej wersji).
Przycisk „Posłuchaj” otwiera Spotify albo YouTube Music dopiero po stuknięciu.

## Instalacja

Gotowy plik `shelfi-X.Y.Z.apk` jest w zakładce [**Releases**](https://github.com/Pietro555/Shelfi/releases/latest)
repozytorium. Po pobraniu na telefon trzeba zezwolić na instalację z tego źródła. Kolejne wersje instalują się jako aktualizacja z zachowaniem danych;
aplikacja sama informuje, gdy pojawi się nowsze wydanie, i może je pobrać oraz zainstalować. Wymagany telefon
z 64-bitowym Androidem (praktycznie każdy współczesny).

## Dla programisty

Stack: Expo SDK 58, React Native, TypeScript, Expo Router, expo-sqlite + Drizzle ORM, expo-camera,
Jest + React Native Testing Library. Wymagany Node 24 LTS (`.nvmrc`).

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
- [Wikipedia](https://www.wikipedia.org) i [Wikimedia Commons](https://commons.wikimedia.org) – opisy i zdjęcia
  artystów (CC BY-SA i licencje wskazane przy plikach).

Aplikacja korzysta wyłącznie z darmowych API bez kluczy.

## Licencja

© 2026 Sebastian Pietrowcow. Wszelkie prawa zastrzeżone. Kod jest publiczny do wglądu, ale nie jest open source: możesz
pobrać APK z Releases i używać go prywatnie, bez kopiowania i rozpowszechniania. Szczegóły w pliku [LICENSE](LICENSE).
