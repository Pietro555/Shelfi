# Shelfi

Wirtualna półka na płyty CD (później winyle) na Androida. Dane tylko lokalnie w telefonie, bez serwera.
Pełny opis: [docs/superpowers/specs/2026-12-12-shelfi-design.md](docs/superpowers/specs/2026-12-12-shelfi-design.md).

@AGENTS.md

## Stack

Expo SDK 58 + React Native + TypeScript (strict), Expo Router, Jest (`jest-expo`) + React Native Testing Library 14
(`render` jest asynchroniczny: `await render(...)`), `expo-sqlite` + Drizzle ORM (tryb synchroniczny).
`expo-camera` (skaner kodów, ekran `src/app/add/scan.tsx`; logika odczytów w `src/barcode/scanGate.ts`).
Aktualizacje: `src/update/` sprawdza GitHub Releases (`releases/latest`, raz na dobę), w APK pobiera plik i otwiera
instalator (`expo-intent-launcher`, `REQUEST_INSTALL_PACKAGES`), w Expo Go linkuje APK; wymaga publicznego repo.
„Co nowego” po aktualizacji: `src/whatsNew/` (opisy z GitHub Releases, własny mini-parser Markdown, ekran
`src/app/whats-new.tsx`, klucz `shelfi.whatsNew.seen`); opisy wydań pisz w tym samym układzie (`##`, punkty `- `).
APK budowany tylko dla `arm64-v8a`. Wibracja przy skanie: `src/barcode/scanFeedback.ts` (`expo-haptics`).
Dźwięki interfejsu: `src/sound/` (`expo-audio`, próbki z `scripts/generate-sounds.js` w `assets/sounds/`, ustawienie
`shelfi.sounds`); odsłuch 30 s: `src/preview/` (Deezer API bez klucza, linki fragmentów wygasają – nie zapisywać).
Tryb dźwięku tylko przez `src/sound/audioMode.ts` (poczekaj na obietnicę przed `play()`): tryb dzwonka telefonu (cichy,
wibracje) nie wpływa na żaden dźwięk aplikacji – decydują ustawienie „Dźwięki” i głośność multimediów;
`playsInSilentMode: true` zawsze jawnie (pominięte działa na Androidzie jak `false` i pauzuje odtwarzacze).
Kolor grzbietu z okładki: `src/spineColor/` (`expo-image-manipulator` 24×24 + `jpeg-js`, liczony w tle, kolumna `spine_color`).
Okładka na pełnym ekranie: `src/covers/components/CoverViewer.tsx` (`Modal`, dotyk przez zdarzenia respondera, obliczenia w
`src/covers/zoom.ts`; bez gesture-handler i Reanimated).
Tryb offline (Ustawienia → Internet, klucz `shelfi.offline`): `src/offline/`; każde zapytanie sieciowe idzie przez
`onlineFetch`, a pobieranie plików przez moduł natywny poprzedza `assertOnline()` (inaczej tryb offline go nie zablokuje).
Brak internetu: `src/offline/internet.ts` (`expo-network`). `assertInternet()` przed wyszukiwaniem blokuje tylko przy braku
jakiejkolwiek sieci (`none`); sieć bez potwierdzonego internetu (`weak`, też VPN) daje samo ostrzeżenie. W testach: `setNetwork`.
Dodawanie z listy skanów: `src/batch/` (lista w kv-store `shelfi.batch`) zapisuje płytę po wydaniu i okładce, a resztę
danych dociąga trwała kolejka `src/enrich/extrasQueue.ts` (`shelfi.extrasQueue`). Zapytania MusicBrainz w tle idą przez
`musicBrainz.background` (ustępują wyszukiwaniu, wspólny limit 1/s). Brak obrazu to tylko 404, inne błędy pobierania rzucaj dalej
(kolejka je ponawia). Ekran pokazujący dane uzupełniane w tle odświeżaj przez `useDbRefresh` (`src/db/`). „Uzupełnij wszystko”: `src/enrich/fillAll.ts`.
Obrazy uzupełniaj przez `fillEach` (`src/enrich/fillEach.ts`): ponawia `NetworkError` po przejściu listy. `fetch` z Expo zgłasza brak sieci jako
`FetchError` (nie `TypeError`), więc zamieniaj go na `NetworkError`; treść wyjątku idzie do logu, nie na ekran.
Klawiatura: Android edge-to-edge nie zmniejsza okna, więc przewijane formularze używają `useKeyboardAwareScroll`
(`src/keyboard/`, miejsce pod treścią + przewinięcie do pola z kursorem; bez dodatkowych bibliotek).
Aparatu nie da się przetestować w chmurze ani na web: skaner sprawdza się na telefonie w Expo Go.
Logi (`src/log/`, ekran `src/app/logs.tsx`): `appLog.info/warn/error(tag, tekst)` – ostatnie 300 wpisów w kv `shelfi.log`,
adresy bez parametrów; zapytania zapisuje `onlineFetch`, awarie `startLog()`. Błąd, którego nie widać na ekranie, zapisuj w logu.
Ekran błędu (`src/errors/`): `AppErrorBoundary` otacza każdy ekran (`screenLayout` w `_layout.tsx`) i całą aplikację, a błędy
spoza rysowania pokazuje `FatalErrorOverlay`. Nieudaną automatyczną kopię pokazuje na półce `AutoBackupErrorBanner`.
Narzędzia deweloperskie: Ustawienia → „Narzędzia deweloperskie” (`src/app/dev.tsx`, `src/devTools/`), w Expo Go zawsze,
w APK po 7 stuknięciach w numer wersji (`src/devTools/devMode.ts`). Pomiar czasów na telefonie;
dane testowe tylko w `__DEV__`: 500 płyt z okładkami (mbid `test-…`, usuwane jednym przyciskiem).
Pliki obrazów: nieużywane sprząta `src/storage/orphanCleanup.ts` raz na dobę po starcie; w SDK 58 `File.copy`/`write`
są asynchroniczne, w kodzie synchronicznym używaj `copySync`/`writeSync`.
Artyści: kolejność i indeks A–Z po `artistSortKey` (`artists.sortName` z MusicBrainz: „Beatles, The”, „Young, Neil”; ręczni artyści
bez niej, więc po nazwie). Płyta wspólna należy do każdego ze swoich artystów (`groupByArtist`, `getArtistShelf`), a ekran artysty
otwieraj nazwą jednego artysty, nie całym `artistCredit`.
Usuwanie płyt z ekranów: zawsze `deleteWithUndo` (`src/shelf/pendingDelete.ts`): wiersze znikają od razu, obrazy po 8 s, a pasek
„Cofnij” (`UndoDeleteBar`) stoi w `_layout.tsx`; ekran z listą płyt odświeża się po cofnięciu przez `useDeleteUndone(refresh)`.

## Polecenia

Wymagany Node 24 LTS (`.nvmrc`). Na nowszym Node (np. 26) `better-sqlite3`, używany tylko w testach bazy,
może nie mieć gotowej binarki. `npm ci` przejdzie, ale testy bazy się nie uruchomią.


- `npm start` – serwer deweloperski (Expo Go: skan QR)
- `npm test` – testy Jest
- `npm run typecheck` – `tsc --noEmit`
- `npm run lint` – ESLint (`expo lint`)
- `npm run db:generate` – nowa migracja po zmianie `src/db/schema.ts` (nigdy nie edytuj istniejących migracji)
- `npm run web:preview` – wersja web pod http://localhost:8081 (eksport + serwer z nagłówkami COOP/COEP;
  `npx expo start --web` nie działa z bazą, bo SDK 58 nie wysyła tych nagłówków dla strony HTML)

Przed zgłoszeniem zadania jako gotowe: `npm run typecheck && npm run lint && npm test`.

## Struktura

- `src/app/` – tylko ekrany (Expo Router); każdy plik to trasa, więc testów tu nie trzymamy
- `src/<funkcja>/` – logika według funkcji (np. `src/barcode/`, `src/db/`, `src/musicbrainz/`, `src/backup/`)
- testy w `__tests__/` obok kodu; testy ekranów w `src/__tests__/`
- import z `src/` przez alias `@/` (np. `@/barcode/normalize`)
- specyfikacje: `docs/superpowers/specs/`, plany: `docs/superpowers/plans/`

## Baza danych

- Schemat: `src/db/schema.ts`, migracje: `drizzle/` (generowane), otwarcie: `src/db/client.ts`, dostęp w ekranach: `useDb()`.
- `tracks.artist_credit`: tylko wykonawca inny niż artysta płyty; `null` = nie sprawdzano, `''` = taki sam. Nie tworzy
  wierszy w `artists` (składanka nie zaśmieca widoku „Artyści”); w formularzu linia `Artysta | Tytuł`.
- Logika danych jako funkcje przyjmujące `db: ShelfDb` (np. `src/shelf/repository.ts`).
- Testy na prawdziwym SQLite w pamięci: `createTestDb()` z `src/db/testing/testDb.ts` (better-sqlite3).

## Budowa APK

Produkt końcowy to plik APK do instalacji na dowolnym Androidzie. Instrukcja dla właściciela: [docs/wydanie.md](docs/wydanie.md).
- Wersja tylko w `package.json` (`version`, X.Y.Z, Y i Z < 100). `app.config.js` rozszerza `app.json` o `version`
  i `android.versionCode` (`plugins/versionCode.js`); w kodzie wersja to `APP_VERSION` z `@/appVersion`.
- Workflow `.github/workflows/android.yml`: `expo prebuild` + `gradlew assembleRelease`. Tag `vX.Y.Z` → podpisany APK
  w GitHub Releases (sekrety `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`);
  PR zmieniający budowanie lub uruchomienie ręczne → tylko sprawdzenie, że APK się buduje (bez pliku do pobrania).
  Zmiany testuje się w Expo Go, a potem w zwykłym APK z wydania.
- Podpis dopisuje plugin `plugins/withReleaseSigning.js` (zmienne `SHELFI_KEYSTORE_*`); `android/` nie commitujemy.
- Dane w Expo Go i w zainstalowanym APK są oddzielne. Kolekcję (także na inny telefon) przenosi się przez
  półka → Ustawienia (koło zębate) → „Kopia zapasowa” → „Zapisz na telefonie” (wybór folderu) lub „Udostępnij kopię”, a na docelowym urządzeniu „Importuj z pliku” (jeden plik JSON z okładkami).
  Kopia zapisuje się płyta po płycie (`src/backup/writeBackup.ts`), bez całej kolekcji w pamięci.
  Import też czyta plik po kawałku (`readBackup.ts`, `albumSplitter.ts`); nie wracaj do `File.text()` + `JSON.parse`.
  Kopia skrócona (tylko automatyczna, `images: "own"`) pomija obrazy do ponownego pobrania; zdjęcia użytkownika
  poznaje po nazwie pliku `own-…` (`ownCover.ts`), więc zachowuj ten prefiks. Każda zmiana płyty ma ustawiać
  `updatedAt`, inaczej automatyczna kopia ją pominie. Przed „Zastąp” powstaje kopia półki (`safetyCopy.ts`).
  Automatyczna kopia (`src/autoBackup/`): folder SAF, pliki `shelfi-auto-*.json`, rotacja, uruchamiana po starcie i przy wyjściu z aplikacji.
- `eas.json` zostaje jako alternatywa (EAS Build wymaga konta Expo).

## Zasady

- UI po polsku.
- TDD dla logiki: najpierw test, który nie przechodzi.
- Zależności tylko przez `npx expo install <pakiet>` (w chmurze: `EXPO_OFFLINE=1 npx expo install ...`, bo api.expo.dev jest zablokowane).
- Żadnych sekretów ani tokenów API w repo; tylko darmowe API bez kluczy.
- MusicBrainz: maks. 1 zapytanie/s, nagłówek `User-Agent: Shelfi/<wersja> ( https://github.com/Pietro555/Shelfi )`.
- Każdy etap to osobny PR; CI (typecheck, lint, test) musi być zielone.

## Dokumentacja

Expo zmienia API co wydanie. Przed użyciem API Expo, expo-sqlite czy Drizzle sprawdź aktualną dokumentację
przez serwer MCP Context7 (`.mcp.json`) albo wersjonowaną dokumentację Expo (patrz AGENTS.md).
