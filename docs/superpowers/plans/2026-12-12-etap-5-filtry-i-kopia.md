# Etap 5: sortowanie, filtry i kopia zapasowa – plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Artyści mają zdjęcia z Wikipedii. Półkę da się przeszukać (tytuł/artysta), przefiltrować po formacie, posortować i przełączyć z siatki okładek na widok pogrupowany po artyście. Całą kolekcję, razem z okładkami, da się wyeksportować do jednego pliku i zaimportować na innym telefonie albo w APK, przez scalenie lub zastąpienie.

**Architecture:** Filtrowanie i sortowanie to czysta funkcja `filterShelf` na liście z `listShelf`, bez nowych zapytań SQL (kolekcja ma dziesiątki do setek płyt). Kopia zapasowa to jeden plik JSON w wersji 1, z okładkami w base64. Nie trzeba biblioteki ZIP, a okładki ręcznych płyt (zdjęcia z aparatu) też przetrwają. Logika eksportu, walidacji i importu jest w `src/backup/` i przyjmuje wstrzykiwane funkcje plikowe, więc testy idą na SQLite w pamięci. Ekran `src/app/backup.tsx` łączy je z `expo-file-system` i `expo-sharing`.

**Tech Stack:** jak w etapie 4 + `expo-sharing` ~58.0.24. Plik do importu wybiera `File.pickFileAsync` z `expo-file-system`, więc `expo-document-picker` nie jest potrzebny.

**Spec:** `docs/superpowers/specs/2026-12-12-shelfi-design.md`

## Global Constraints

- Offline: wyszukiwanie i filtrowanie kolekcji działa bez sieci.
- Kopia: eksport do jednego pliku; import z zastępowaniem lub scalaniem (klucz: `mbid`, gdy jest, w przeciwnym razie własne `id`).
- Anty-cel: utrata kolekcji. Import jest jedną transakcją; niepoprawny plik nie zmienia niczego; „Zastąp” wymaga potwierdzenia.
- Dane w Expo Go i w APK są rozdzielne; kopia jest drogą przeniesienia kolekcji (także na inny telefon).
- API SDK 58 (sprawdzone w typach paczek): `new File(Paths.cache, name).write(text)`, `file.text()`, `file.base64()`, `file.write(b64, { encoding: 'base64' })`, `File.pickFileAsync()` → `{ result: File | null, canceled }`, `Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle })`.
- UI po polsku; TS strict; TDD dla logiki; zależności przez `EXPO_OFFLINE=1 npx expo install`.

## Review Focus

1. Plik nie jest kopią Shelfi (inny JSON, uszkodzony, wersja > 1): czytelny błąd, baza i okładki bez zmian (Task 3).
2. Import „Scal” płyty, która już jest (to samo `mbid`, a dla ręcznych to samo `id`): pominięta i policzona, bez duplikatu i bez błędu (Task 4).
3. Błąd w połowie importu (np. zapis okładki rzuca wyjątek): nic nie zostaje dodane, a zapisane już pliki okładek są usuwane (Task 4).
4. Wyszukiwanie bez polskich znaków i wielkości liter: „zolw” znajduje „Żółw”, „kult” znajduje „KULT” (Task 1).
5. Płyta bez okładki albo z okładką, której pliku już nie ma: eksport działa, a w kopii jest `cover: null` (Task 3).

---

### Task 1: Filtrowanie i sortowanie półki

**Files:**
- Create: `src/shelf/filterShelf.ts`
- Modify: `src/shelf/types.ts` (`ShelfItem.addedAt: number`), `src/shelf/repository.ts` (`toShelfItem` mapuje `addedAt`)
- Test: `src/shelf/__tests__/filterShelf.test.ts`

**Interfaces:**
- Produces: `type ShelfSort = 'artist' | 'title' | 'year' | 'added'`; `interface ShelfFilter { query: string; format: 'ALL' | AlbumFormat; sort: ShelfSort }`; `filterShelf(items: ShelfItem[], f: ShelfFilter): ShelfItem[]`.
  - `query`: każde słowo musi wystąpić w „tytuł + artysta”, bez wielkości liter i znaków diakrytycznych (`normalize('NFD')`, usunięcie `\p{M}`, `ł→l`).
  - `artist`: jak `listShelf` (artysta, rok, tytuł; `Intl.Collator('pl')`); `title`: tytuł, potem artysta; `year`: rosnąco, `null` na końcu; `added`: najnowsze pierwsze.

- [ ] **Step 1: Testy (RED)**
  - `'puste zapytanie i ALL zwracają wszystko w kolejności artysty'`.
  - `'zapytanie bez polskich znaków i wielkości liter: „zolw” → „Żółw”, „kult” → „KULT”'`.
  - `'kilka słów: każde musi pasować (tytuł lub artysta)'`: `'beatles abbey'` → tylko Abbey Road.
  - `'filtr formatu VINYL zostawia tylko winyle'`.
  - `'sort year: rosnąco, bez roku na końcu'`; `'sort added: najnowsze pierwsze'`; `'sort title'`.
- [ ] **Step 2:** `npx jest src/shelf` → FAIL. **Step 3:** implementacja. **Step 4:** `npx jest src/shelf` → PASS (także stare testy `listShelf` po dodaniu `addedAt`).
- [ ] **Step 5:** commit `feat: filtrowanie i sortowanie półki`.

### Task 2: Pasek wyszukiwania i filtrów na półce

**Files:**
- Create: `src/shelf/components/ShelfToolbar.tsx`
- Modify: `src/app/index.tsx`, `src/shelf/components/ShelfGrid.tsx` (prop `emptyText?: string`)
- Test: `src/__tests__/ShelfToolbar.test.tsx`

**Interfaces:**
- Consumes: `filterShelf`, `ShelfFilter` (Task 1).
- Produces: `ShelfToolbar({ value: ShelfFilter; onChange: (f: ShelfFilter) => void; count: number })`. Pole „Szukaj na półce”, przyciski formatu „Wszystkie / CD / Winyle” i sortowania „Artysta / Tytuł / Rok / Ostatnio dodane” (stała szerokość, zaznaczony wyróżniony kolorem; bez skakania). Pod spodem „Płyt: N”.

- [ ] **Step 1: Testy (RED):** wpisanie tekstu wywołuje `onChange` z nowym `query`; stuknięcie „Winyle” → `format: 'VINYL'`; „Rok” → `sort: 'year'`; pokazuje „Płyt: 3”.
- [ ] **Step 2:** FAIL. **Step 3:** komponent. **Step 4:** PASS.
- [ ] **Step 5:** półka: stan `ShelfFilter` (domyślnie `{ query: '', format: 'ALL', sort: 'artist' }`, nie zapisujemy go między uruchomieniami), `ShelfToolbar` jako `ListHeaderComponent`, `emptyText`: przy pustej półce „Twoja półka jest pusta”, przy braku trafień „Nic nie pasuje do wyszukiwania”. W nagłówku półki dochodzi link „Kopia” → `/backup`.
- [ ] **Step 6:** `npm run typecheck && npm run lint && npm test` → zielone; commit `feat: wyszukiwanie, filtr formatu i sortowanie na półce`.

### Task 2a: Zdjęcia artystów (prośba właściciela, 2026-12-12)

Źródło: to samo co opis artysty. Odpowiedź Wikipedii `page/summary` ma pole `thumbnail.source` (zdjęcie główne artykułu z Wikimedia Commons). Nie trzeba dodatkowego zapytania ani klucza.

**Files:**
- Modify: `src/db/schema.ts` (`artists.imagePath: text('image_path')`) + nowa migracja `npm run db:generate`; `src/shelf/types.ts` (`ArtistInput.imagePath?`, `ShelfItem.artistImagePath: string | null` = zdjęcie pierwszego artysty, `AlbumDetails.artists[].imagePath`); `src/shelf/repository.ts`; `src/artistBio/artistBio.ts` (`ArtistBio.imageUrl: string | null`); `src/add/prepareAlbum.ts`, `src/add/services.ts`; `src/covers/coverFiles.ts` (`downloadImageFile(url, prefix)`, wspólne z okładkami); `src/shelf/components/AlbumDetailsView.tsx` (zdjęcie przy „O artyście”)
- Create: `src/artistBio/fillMissingImages.ts`
- Test: `src/artistBio/__tests__/artistBio.test.ts`, `src/add/__tests__/prepareAlbum.test.ts`, `src/shelf/__tests__/repository.test.ts`, `src/artistBio/__tests__/fillMissingImages.test.ts`, `src/db/__tests__/migrations.test.ts` (jeśli istnieje test migracji – dopisać przypadek)

**Interfaces:**
- Produces:
  - `fetchArtistBio` zwraca `imageUrl` z `summary.thumbnail?.source ?? null` (fixture `wiki-summary-pl.json` dostaje `thumbnail`).
  - `prepareAlbum` deps: `downloadArtistImage: (url: string) => Promise<string | null>`; ustawia `artist.imagePath`. Błąd lub `null` nie blokują dodania.
  - `upsertArtist` zapisuje `imagePath` tak jak inne pola: tylko gdy niepuste.
  - `deleteAlbum(db, id): string[]` zwraca `imagePath` usuniętych (osieroconych) artystów; ekran albumu kasuje te pliki (`deleteCoverFile`).
  - `fillMissingArtistImages(db, deps: { fetchBio: (mbid: string) => Promise<ArtistBio | null>; download: (url: string) => Promise<string | null> }): Promise<number>` – dla artystów z `mbid` i bez `imagePath`, po kolei; zwraca liczbę uzupełnionych.

- [ ] **Step 1: Testy (RED)**
  - `artistBio`: `'zwraca imageUrl z thumbnail Wikipedii'`; `'brak thumbnail → imageUrl: null'`.
  - `prepareAlbum`: `'pobiera zdjęcie artysty i ustawia imagePath'`; `'błąd pobierania zdjęcia nie blokuje albumu'`.
  - `repository`: `'listShelf zwraca artistImagePath pierwszego artysty'`; `'deleteAlbum zwraca ścieżki zdjęć osieroconych artystów'`; `'ponowne dodanie bez zdjęcia nie kasuje zapisanego imagePath'`.
  - `fillMissingImages`: `'uzupełnia tylko artystów z mbid i bez zdjęcia; liczy sukcesy'`.
  - migracja: istniejąca baza z danymi przechodzi na nowy schemat bez utraty albumów (wzorem testów z etapu 2).
- [ ] **Step 2:** FAIL. **Step 3:** schemat + `npm run db:generate` (nie edytować starych migracji), implementacja. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `feat: zdjęcia artystów z Wikipedii`.

### Task 2b: Widok pogrupowany po artyście (prośba właściciela, 2026-12-12)

Wzór: zrzut od właściciela. Artysta z kilkoma płytami to jedna karta: awatar, nazwa, „N płyt” i rząd miniatur okładek. Płyta jedynego albumu artysty to wiersz: okładka, tytuł, artysta, „rok · format”.

**Files:**
- Create: `src/shelf/groupByArtist.ts`, `src/shelf/components/ShelfByArtist.tsx`
- Modify: `src/shelf/components/ShelfToolbar.tsx` (przełącznik widoku „Siatka / Artyści”), `src/app/index.tsx`
- Test: `src/shelf/__tests__/groupByArtist.test.ts`, `src/__tests__/ShelfByArtist.test.tsx`

**Interfaces:**
- Consumes: `ShelfItem`, `filterShelf` (Task 1).
- Produces:
  - `type ShelfView = 'grid' | 'artists'`, pole `view: ShelfView` w `ShelfFilter` (domyślnie `'grid'`).
  - `interface ArtistGroup { artist: string; items: ShelfItem[] }` i `groupByArtist(items: ShelfItem[]): ArtistGroup[]`. Grupuje po `artistCredit` bez wielkości liter i diakrytyków (ta sama normalizacja co w Task 1). Kolejność grup i płyt w grupie jest taka jak na wejściu, czyli po `filterShelf`, więc sortowanie i wyszukiwanie działają też w tym widoku.
  - `ShelfByArtist({ groups, onPress })`: `FlatList` grup. Grupa z ≥ 2 płytami to karta z awatarem (`artistImagePath` pierwszej płyty w okrągłym kadrze, a bez zdjęcia kółko z inicjałami), nazwą, „N płyty/płyt” (polska odmiana: 2–4 „płyty”, 5+ „płyt”, z wyjątkiem 12–14) i poziomym rzędem miniatur. Stuknięcie miniatury otwiera płytę. Grupa z 1 płytą to wiersz jak na wzorze.

- [ ] **Step 1: Testy (RED)**
  - `groupByArtist`: `'płyty tego samego artysty w jednej grupie, kolejność zachowana'`; `'„KULT” i „Kult” to jeden artysta'`; `'pusta lista → []'`.
  - `ShelfByArtist`: karta pokazuje „Linkin Park” i „3 płyty”; artysta z 1 płytą pokazuje wiersz z tytułem i „2012 · CD”; stuknięcie miniatury wywołuje `onPress(id)`.
  - `ShelfToolbar`: „Artyści” → `onChange` z `view: 'artists'`.
- [ ] **Step 2:** FAIL. **Step 3:** implementacja. **Step 4:** PASS.
- [ ] **Step 5:** półka renderuje `ShelfGrid` albo `ShelfByArtist` zależnie od `view`; `npm run typecheck && npm run lint && npm test` → zielone; commit `feat: widok półki pogrupowany po artyście`.

### Task 3: Eksport i walidacja kopii

**Files:**
- Create: `src/backup/types.ts`, `src/backup/exportBackup.ts`, `src/backup/parseBackup.ts`
- Test: `src/backup/__tests__/exportBackup.test.ts`, `src/backup/__tests__/parseBackup.test.ts`

**Interfaces:**
- Consumes: `createTestDb`, `addAlbum`, `getAlbum`, `listShelf`.
- Produces:
  - `interface BackupV1 { app: 'shelfi'; version: 1; exportedAt: string; albums: BackupAlbum[] }`; `BackupAlbum` = wszystkie kolumny albumu (`id, mbid, releaseGroupMbid, source, title, year, label, barcode, format, addedAt, notes`) + `artists: { artist: ArtistInput (bez imagePath) & { image: string | null }; joinPhrase: string | null }[]` (base64 zdjęcia artysty) + `tracks: TrackInput[]` + `cover: { mime: 'image/jpeg'; base64: string } | null`.
  - `exportBackup(db: ShelfDb, readImage: (path: string) => Promise<string | null>, now?: Date): Promise<BackupV1>`. `readImage` (okładki i zdjęcia artystów) zwraca base64 albo `null`, a wyjątek traktuje jak `null`.
  - `class BackupFormatError extends Error`; `parseBackup(text: string): BackupV1`. Rzuca `BackupFormatError` z komunikatem „To nie jest plik kopii Shelfi.” (zły JSON, brak `app: 'shelfi'`, brak `albums`) albo „Ta kopia pochodzi z nowszej wersji Shelfi.” (`version > 1`). Sprawdza minimum każdego albumu: `id`, `title`, `source`, `artists[]`, `tracks[]`.

- [ ] **Step 1: Testy (RED)**
  - eksport: 2 albumy (jeden z bio artysty i utworami na 2 płytach) → `albums.length === 2`, pola i utwory zgodne z `getAlbum`, `version === 1`, `app === 'shelfi'`.
  - `'okładka: base64 z readCover; brak ścieżki albo brak pliku (null lub wyjątek) → cover: null'`.
  - parse: poprawny eksport po `JSON.stringify` przechodzi; `'nie-JSON'`, `{}`, `{ app: 'inna' }` → „To nie jest plik kopii Shelfi.”; `version: 2` → „…nowszej wersji…”; album bez `title` → `BackupFormatError`.
- [ ] **Step 2:** `npx jest src/backup` → FAIL. **Step 3:** implementacja. **Step 4:** PASS.
- [ ] **Step 5:** commit `feat: eksport i walidacja kopii zapasowej`.

### Task 4: Import kopii (scalenie / zastąpienie)

**Files:**
- Create: `src/backup/importBackup.ts`
- Modify: `src/shelf/types.ts` (`NewAlbum.id?: string`), `src/shelf/repository.ts` (`addAlbum` używa `album.id ?? newId()`; czas dodania przez istniejący parametr `now`)
- Test: `src/backup/__tests__/importBackup.test.ts`

**Interfaces:**
- Consumes: `BackupV1` (Task 3), `addAlbum`, `deleteAlbum`, `listShelf`.
- Produces: `importBackup(db: ShelfDb, backup: BackupV1, mode: 'merge' | 'replace', files: { saveImage: (base64: string) => string; deleteImage: (path: string) => void }): { added: number; skipped: number; removedCoverPaths: string[] }`.
  - Wszystko w jednej `db.transaction`. `merge`: pomija album, gdy na półce jest to samo `mbid`, a gdy `mbid` brak, to samo `id`. `replace`: usuwa wszystkie albumy (i osieroconych artystów), potem dodaje wszystkie.
  - Zachowuje `id` i `addedAt` z kopii. Okładka i zdjęcia artystów: `saveImage(base64)` → ścieżka.
  - Przy wyjątku: transakcja się wycofuje, `deleteImage` dla plików zapisanych w tym imporcie, wyjątek leci dalej.
  - `removedCoverPaths` (tylko `replace`): ścieżki okładek usuniętych albumów i zdjęć usuniętych artystów. Ekran kasuje je po udanym imporcie, nie wcześniej.

- [ ] **Step 1: Testy (RED)**
  - `'merge do pustej bazy dodaje wszystko z id, addedAt, artystami, utworami i okładką'`.
  - `'merge pomija płyty już obecne (to samo mbid, a dla ręcznych to samo id) i je liczy'` → `{ added: 1, skipped: 2 }`, brak duplikatów w `listShelf`.
  - `'replace usuwa dotychczasowe płyty i zwraca ścieżki ich okładek'`.
  - `'błąd saveImage w połowie: baza bez zmian, zapisane pliki usunięte'` (`deleteImage` wywołane dla zapisanych plików; `listShelf` jak przed importem).
- [ ] **Step 2:** `npx jest src/backup src/shelf` → FAIL. **Step 3:** implementacja. **Step 4:** PASS.
- [ ] **Step 5:** commit `feat: import kopii zapasowej (scalenie i zastąpienie)`.

### Task 5: Ekran kopii zapasowej

**Files:**
- Create: `src/app/backup.tsx`, `src/backup/backupFiles.ts`
- Modify: `package.json` (`EXPO_OFFLINE=1 npx expo install expo-sharing`), `src/app/_layout.tsx` (trasa `backup`, tytuł „Kopia zapasowa”)

**Interfaces:**
- Consumes: `exportBackup`, `parseBackup`, `importBackup`, `deleteCoverFile`.
- Produces (`backupFiles.ts`, cienka warstwa na `expo-file-system`): `readImageBase64(path): Promise<string | null>`, `saveImageBase64(base64): string` (plik `cover-<uuid>.jpg` w katalogu okładek z `coverFiles.ts`), `writeBackupFile(json: string, date: Date): File` (`Paths.cache`, nazwa `shelfi-kopia-RRRR-MM-DD.json`).

- [ ] **Step 1:** instalacja `expo-sharing`.
- [ ] **Step 2: Ekran**
  - „Eksportuj kolekcję”: `exportBackup` → `writeBackupFile` → `Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię Shelfi' })`. W trakcie spinner i zablokowane przyciski. Opis: „Zapisz plik na Dysku Google, w Plikach albo wyślij na inny telefon.”
  - „Importuj z pliku”: `File.pickFileAsync()`; anulowanie → nic. `parseBackup(await file.text())`; błąd → komunikat z `BackupFormatError.message`. Potem `Alert` „Kopia zawiera N płyt. Jak zaimportować?” z opcjami „Scal” / „Zastąp” / „Anuluj”. „Zastąp” → drugi `Alert` „Zastąpić całą półkę (M płyt)? Tego nie da się cofnąć.”. Wynik: „Dodano X płyt, pominięto Y (już były na półce).” Po `replace` `deleteCoverFile` dla `removedCoverPaths`.
  - „Pobierz brakujące zdjęcia artystów”: `fillMissingArtistImages` z `services`; spinner, wynik „Uzupełniono N zdjęć.”; przy braku sieci „Brak połączenia z internetem.” (gdy 0 i był błąd sieci – wystarczy komunikat ogólny „Nie udało się pobrać zdjęć.”).
  - Web: „Kopia zapasowa działa w aplikacji na telefonie.” (`Platform.OS === 'web'`).
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test` oraz `npx expo export --platform android` i `web` → bez błędów.
- [ ] **Step 4:** commit `feat: ekran kopii zapasowej (eksport i import)`.

### Task 6: Dokumentacja i recenzja

- [ ] **Step 1:** `CLAUDE.md`: w „Budowa APK” zdanie, że kolekcję z Expo Go do APK (albo na inny telefon) przenosi się przez „Kopia → Eksportuj” i „Importuj”; w strukturze `src/backup/`. Commit `docs: kopia zapasowa w CLAUDE.md`.
- [ ] **Step 2:** recenzja całej gałęzi (świeży recenzent), poprawki Critical/Important przez TDD, PR „Etap 5: filtry, sortowanie i kopia zapasowa”, CI zielone.
- [ ] **Step 3:** właściciel w Expo Go: wyszukiwanie, filtry i widok „Artyści”, eksport (zapis na Dysku lub w Plikach), import „Scal” tego samego pliku (wszystko pominięte), import na drugim urządzeniu albo w APK.
