# Etap 4: skaner kodów kreskowych – plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kod kreskowy płyty CD da się zeskanować aparatem telefonu. Aplikacja najpierw sprawdza lokalnie, czy płyta już jest na półce (działa offline, np. w sklepie), a potem szuka wydania w MusicBrainz. Jeden wynik prowadzi prosto do podglądu, kilka do listy wyboru, a brak wyników do ręcznego dodania z zachowanym kodem.

**Architecture:** Ekran `src/app/add/scan.tsx` z `CameraView` z `expo-camera` (tylko EAN-13 i UPC-A). Logika jest poza ekranem i testowana w Jest. `src/barcode/scanGate.ts` przepuszcza kod dopiero po 2 identycznych, poprawnych odczytach z rzędu, co chroni przed błędnym odczytem. `findAlbumByBarcode` w repozytorium sprawdza półkę. `barcodeOutcome` decyduje, co zrobić z wynikami. Po skanie ekran robi `router.replace('/add?barcode=…')`, a ekran „Dodaj” sam uruchamia wyszukiwanie, więc skan i ręcznie wpisany kod idą tą samą ścieżką.

**Tech Stack:** jak w etapie 3 + `expo-camera` ~58.0.14 (jest w Expo Go, więc nie trzeba development builda).

**Spec:** `docs/superpowers/specs/2026-12-12-shelfi-design.md`

## Global Constraints

- Kody: EAN-13 / UPC-A, normalizacja przez `normalizeBarcode` z etapu 1 (szukamy wszystkich wariantów).
- Wiele wyników dla kodu → użytkownik wybiera z listy. Nic nie jest dodawane bez stuknięcia „Dodaj na półkę” (anty-cel: ciche dodanie złego wydania).
- Duplikaty: ostrzeżenie, jeśli kod kreskowy już jest na półce.
- Bez trybu seryjnego: jeden skan prowadzi do jednej płyty.
- UI po polsku; TS strict; TDD dla logiki; zależności przez `EXPO_OFFLINE=1 npx expo install`.
- API `expo-camera` dla SDK 58 (sprawdzone w typach paczki 58.0.14): `CameraView` z `barcodeScannerSettings={{ barcodeTypes: ['ean13','upc_a'] }}`, `onBarcodeScanned({ type, data })`, `active`, `enableTorch`, `useCameraPermissions()`. Plugin `expo-camera` z `cameraPermission` i `recordAudioAndroid: false`.
- W chmurze nie ma aparatu ani MusicBrainz. Kamerę testuje właściciel w Expo Go na Androidzie.

## Review Focus

1. Brak zgody na aparat (odmowa, także trwała): ekran wyjaśnia sytuację po polsku, daje „Otwórz ustawienia” i „Wpisz kod ręcznie”, bez crasha (Task 4, test ręczny i przegląd).
2. Pojedynczy błędny odczyt albo kod innego typu (np. QR, EAN-8): ignorowany, skaner działa dalej (Task 1).
3. Wiele zdarzeń `onBarcodeScanned` po akceptacji kodu (kamera wysyła je seriami): tylko jedna nawigacja (Task 1, blokada po akceptacji).
4. Zeskanowany kod już na półce, także offline: komunikat „Ta płyta jest już na półce” z „Pokaż”, a wyszukiwanie online nadal dostępne (Task 2 i 3).
5. Kod zapisany na półce jako UPC-A (12 cyfr), a zeskanowany jako EAN-13 z wiodącym 0 (i odwrotnie): ma być rozpoznany jako ta sama płyta (Task 2).

---

### Task 1: Bramka odczytów skanera

**Files:**

- Create: `src/barcode/scanGate.ts`
- Test: `src/barcode/__tests__/scanGate.test.ts`

**Interfaces:**

- Produces: `createScanGate(confirmations = 2): { accept(raw: string): string | null; reset(): void }`. `accept` zwraca kod (cyfry, tak jak odczytane) dopiero przy `confirmations`-tym identycznym, poprawnym (wg `normalizeBarcode`) odczycie z rzędu. Później zwraca `null` aż do `reset()`.

- [ ] **Step 1: Testy (RED)**
  - `'pojedynczy odczyt nie wystarcza, drugi identyczny akceptuje'`: `accept('5099750442227')` → `null`, potem drugi raz → `'5099750442227'`.
  - `'niepoprawny kod (zła cyfra kontrolna, QR, EAN-8) jest ignorowany i nie liczy się do serii'`: `accept('5099750442228')`, `accept('https://x')`, `accept('96385074')` → `null`; potem 2× poprawny → akceptacja.
  - `'inny kod przerywa serię'`: A, B, A → `null` za każdym razem; kolejne A → akceptacja.
  - `'po akceptacji kolejne odczyty dają null aż do reset()'`: po akceptacji `accept(A)` → `null`; `reset()`, potem 2× A → A.
  - `'spacje wokół odczytu są obcinane'`: `' 5099750442227 '` ×2 → `'5099750442227'`.
- [ ] **Step 2:** `npx jest src/barcode/__tests__/scanGate.test.ts` → FAIL (brak modułu).
- [ ] **Step 3:** implementacja w `src/barcode/scanGate.ts`.
- [ ] **Step 4:** ten sam test → PASS.
- [ ] **Step 5:** commit `feat: bramka odczytów skanera (2 zgodne odczyty)`.

### Task 2: Szukanie kodu na półce

**Files:**

- Modify: `src/shelf/repository.ts`
- Test: `src/shelf/__tests__/repository.test.ts` (dopisać `describe('findAlbumByBarcode')`)

**Interfaces:**

- Consumes: `normalizeBarcode(raw): string[] | null`, `createTestDb()`, `addAlbum`.
- Produces: `findAlbumByBarcode(db: ShelfDb, raw: string): ShelfItem | null`. Porównuje kolumnę `albums.barcode` ze wszystkimi wariantami z `normalizeBarcode(raw)` (`inArray`). Przy niepoprawnym kodzie zwraca `null`. Gdy jest kilka trafień, zwraca pierwsze wg `addedAt`. `ShelfItem` składa tak samo jak `listShelf` (wydziel wspólny helper, jeśli trzeba).

- [ ] **Step 1: Testy (RED)**
  - `'znajduje płytę po identycznym kodzie'`: album z `barcode: '5099750442227'` → `findAlbumByBarcode(db, '5099750442227')?.id === album.id`.
  - `'UPC-A na półce, EAN-13 z wiodącym zerem w skanie (i odwrotnie)'`: `barcode: '724384260521'` znajdowany przez `'0724384260521'`; `barcode: '0724384260521'` znajdowany przez `'724384260521'`.
  - `'brak płyty albo niepoprawny kod → null'`.
- [ ] **Step 2:** `npx jest src/shelf` → FAIL.
- [ ] **Step 3:** implementacja.
- [ ] **Step 4:** `npx jest src/shelf` → PASS.
- [ ] **Step 5:** commit `feat: wyszukiwanie płyty na półce po kodzie kreskowym`.

### Task 3: Wyszukiwanie po kodzie – półka, jeden wynik, ręczne dodanie z kodem

**Files:**

- Create: `src/add/barcodeOutcome.ts`
- Modify: `src/add/formMapping.ts`, `src/app/add/index.tsx`, `src/app/add/manual.tsx`, `src/add/components/SearchResults.tsx`
- Test: `src/add/__tests__/barcodeOutcome.test.ts`, `src/add/__tests__/formMapping.test.ts`, `src/__tests__/SearchResults.test.tsx`

**Interfaces:**

- Consumes: `findAlbumByBarcode` (Task 2), `musicBrainz.searchReleases`, `sortCandidates`.
- Produces:
  - `barcodeOutcome(results: ReleaseCandidate[]): { kind: 'none' } | { kind: 'single'; mbid: string } | { kind: 'many' }`.
  - `formToNewAlbum(v, coverPath, barcode: string | null = null)`: zapisuje `barcode` w `NewAlbum`.
  - `SearchResults` dostaje opcjonalny prop `manualLabel?: string` (domyślnie „Dodaj ręcznie”); `onManual` bez zmian.
  - Trasa `/add?barcode=<cyfry>` uruchamia wyszukiwanie po kodzie przy wejściu. Trasa `/add/manual?barcode=<cyfry>` zapisuje kod w ręcznie dodanej płycie.

- [ ] **Step 1: Testy (RED)**
  - `barcodeOutcome`: `[]` → `none`; jeden kandydat → `{ kind: 'single', mbid }`; dwóch → `many`.
  - `formMapping`: `'formToNewAlbum zapisuje kod kreskowy, gdy podany'` (`barcode === '5099750442227'`), a bez trzeciego argumentu `barcode === null`.
- [ ] **Step 2:** `npx jest src/add` → FAIL.
- [ ] **Step 3:** `barcodeOutcome` i parametr `barcode` w `formToNewAlbum`; `npx jest src/add` → PASS.
- [ ] **Step 4: Ekran „Dodaj” (`src/app/add/index.tsx`)**
  - `useLocalSearchParams<{ barcode?: string }>()`. Przy pierwszym renderze z parametrem: wpisz kod w pole i uruchom `search()` (raz, np. `useEffect` z zależnością `[barcode]`).
  - Przy wyszukiwaniu po kodzie najpierw `findAlbumByBarcode(useDb(), code)`. Jeśli jest wynik, pokaż nad wynikami ramkę „Ta płyta jest już na półce: <tytuł> – <artysta>” z przyciskiem „Pokaż” (`router.push('/album/[id]')`). Ramka pokazuje się też wtedy, gdy wyszukiwanie online padnie z braku sieci.
  - Po wynikach online: `single` → `router.push('/add/release/[mbid]')` (podgląd z przyciskiem „Dodaj na półkę”; jedna płyta to nie wybór). Wyjątek: gdy płyta jest już na półce, zostajemy na liście, żeby komunikat był widoczny. `many` → lista. `none` → „Nic nie znaleziono” z przyciskiem „Dodaj ręcznie z tym kodem” (`router.push({ pathname: '/add/manual', params: { barcode } })`).
  - Przycisk „Skanuj kod” w rzędzie z „Szukaj” i „Dodaj ręcznie” → `router.push('/add/scan')`.
- [ ] **Step 5:** `src/app/add/manual.tsx`: odczyt `barcode` z parametrów, przekazanie do `formToNewAlbum`. Przy kodzie pokaż pod tytułem ekranu linię „Kod kreskowy: <cyfry>”.
- [ ] **Step 6:** test `SearchResults` z `manualLabel` (przycisk ma podaną etykietę); `npm run typecheck && npm run lint && npm test` → zielone.
- [ ] **Step 7:** commit `feat: wyszukiwanie po kodzie sprawdza półkę i prowadzi do podglądu lub ręcznego dodania`.

### Task 4: Ekran skanera

**Files:**

- Create: `src/app/add/scan.tsx`
- Modify: `package.json` (przez `EXPO_OFFLINE=1 npx expo install expo-camera`), `app.json`, `src/app/_layout.tsx` (trasa `add/scan`, tytuł „Skanuj kod”), `src/app/index.tsx` (w nagłówku półki obok „Dodaj” link „Skanuj” → `/add/scan`)

**Interfaces:**

- Consumes: `createScanGate` (Task 1), trasa `/add?barcode=` (Task 3).

- [ ] **Step 1:** instalacja `expo-camera` i plugin w `app.json`: `["expo-camera", { "cameraPermission": "Shelfi potrzebuje aparatu, aby skanować kody kreskowe płyt.", "recordAudioAndroid": false }]`.
- [ ] **Step 2: Ekran `scan.tsx`**
  - `useCameraPermissions()`. Gdy brak odpowiedzi, pokaż `ActivityIndicator`. Gdy nie ma zgody i `canAskAgain`, pokaż „Shelfi potrzebuje aparatu, aby odczytać kod kreskowy.” i przycisk „Zezwól”. Gdy zgody nie ma i nie można zapytać ponownie, pokaż przycisk „Otwórz ustawienia” (`Linking.openSettings()`). W obu przypadkach dodaj „Wpisz kod ręcznie” (`router.replace('/add')`).
  - Przy zgodzie: `CameraView` na cały ekran, `facing="back"`, `barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a'] }}`, `active={isFocused}` (z `useIsFocused` z `expo-router`, a jeśli go nie ma, z `@react-navigation/native`; sprawdzić w typach). Na środku ramka celownika i podpis „Nakieruj aparat na kod kreskowy płyty”. Przycisk latarki przełącza `enableTorch` („Latarka”).
  - `onBarcodeScanned={({ data }) => { const code = gate.accept(data); if (code) router.replace({ pathname: '/add', params: { barcode: code } }); }}`, gdzie `gate = useRef(createScanGate()).current`. Wibracja nie jest potrzebna (YAGNI).
  - Na web `CameraView` nie skanuje EAN. Na web ekran pokazuje tylko „Skanowanie działa w aplikacji na telefonie.” i „Wpisz kod ręcznie” (`Platform.OS === 'web'`).
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test` oraz `npx expo export --platform android --output-dir /tmp/exp-android` i to samo dla `web` → bez błędów.
- [ ] **Step 4:** commit `feat: ekran skanera kodów kreskowych (expo-camera)`.

### Task 5: Dokumentacja i recenzja

**Files:**

- Modify: `CLAUDE.md` (`expo-camera` przenieść z „Planowane” do stosu; dopisać, że kamerę testuje się tylko na telefonie w Expo Go)

- [ ] **Step 1:** aktualizacja `CLAUDE.md`, commit `docs: skaner w CLAUDE.md`.
- [ ] **Step 2:** recenzja całej gałęzi (świeży recenzent). Poprawki Critical/Important przez TDD, push, PR „Etap 4: skaner kodów kreskowych”, CI zielone.
- [ ] **Step 3:** właściciel testuje w Expo Go: zgoda na aparat, skan płyty z półki (komunikat o duplikacie), skan nowej płyty (podgląd lub lista), kod spoza MusicBrainz (ręczne dodanie z kodem), latarka, tryb samolotowy (komunikat o półce nadal działa).
