# Etap 3: wyszukiwanie, szczegóły i dodawanie płyt – plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Z półki można wyszukać płytę w MusicBrainz (po tytule/artyście albo wpisanym kodzie kreskowym), obejrzeć szczegóły z listą utworów, okładką i opisem artysty, i dodać ją na półkę z zapisem okładki do pliku. Płytę spoza MusicBrainz można dodać ręcznie, a każdą płytę na półce edytować.

**Architecture:** Klienci sieciowi w `src/musicbrainz/` (MusicBrainz, Cover Art Archive) i `src/artistBio/` (Wikidata + Wikipedia) jako czyste funkcje z wstrzykiwanym `fetch`, testowane na ręcznie przygotowanych odpowiedziach JSON (`__fixtures__/`). Mapowanie odpowiedzi na `NewAlbum` z etapu 2. Pliki okładek w `src/covers/`. Ekrany dodawania w `src/app/add/`, edycja w `src/app/album/[id]/edit.tsx`. Brak sieci = czytelny komunikat i przejście do dodania ręcznego.

**Tech Stack:** jak w etapie 2 + `expo-file-system` (okładki), `expo-image-picker` (okładka ręczna). Bez nowych bibliotek sieciowych (globalny `fetch`).

**Spec:** `docs/superpowers/specs/2026-12-12-shelfi-design.md`

## Global Constraints

- MusicBrainz: `https://musicbrainz.org/ws/2/`, zawsze `fmt=json`, nagłówek `User-Agent: Shelfi/1.0.0 ( https://github.com/Pietro555/Shelfi )`, maks. 1 zapytanie/s (odstęp ≥ 1100 ms, kolejka).
- Tylko darmowe API bez kluczy: MusicBrainz, Cover Art Archive, Wikidata, Wikipedia REST.
- Opis artysty: najpierw polska Wikipedia, potem angielska; zapisujemy `bio`, `bioLang`, `bioSourceUrl`.
- Wyniki pokazują wszystkie formaty z etykietą, CD na górze.
- Okładka zapisana lokalnie jako plik (≈500 px), w bazie tylko ścieżka; brak okładki nie blokuje dodania.
- Kod kreskowy wpisany ręcznie przechodzi przez `normalizeBarcode` (etap 1); szukamy wszystkich wariantów.
- UI po polsku; TS strict; TDD dla logiki.
- W chmurze Claude nie ma dostępu do musicbrainz.org – testy wyłącznie na fixture'ach; prawdziwe API sprawdza właściciel w Expo Go.

## Review Focus

1. Brak internetu / timeout / HTTP 503 z MusicBrainz – komunikat „Brak połączenia…” z przyciskiem „Dodaj ręcznie”, bez crasha (test w Task 1 i Task 5).
2. Wydanie bez `release-group`, bez daty, bez wytwórni, bez utworów (puste `media`) – mapowanie daje `null`/pustą listę, nie wyjątek (test w Task 1).
3. Artysta bez relacji Wikidata albo bez artykułu w pl i en – `bio = null`, dodanie albumu działa (test w Task 2).
4. Okładka 404 w Cover Art Archive dla wydania i grupy wydań – album dodany z `coverPath = null` (test w Task 3).
5. Ręczne dodanie z pustym tytułem lub artystą – formularz nie pozwala zapisać i mówi dlaczego (test w Task 5).

---

### Task 1: Klient MusicBrainz

**Files:**
- Create: `src/musicbrainz/client.ts`, `src/musicbrainz/types.ts`, `src/musicbrainz/mapRelease.ts`
- Create: `src/musicbrainz/__fixtures__/search-barcode.json`, `search-text.json`, `release-full.json`, `release-minimal.json` (ręcznie napisane wg formatu MusicBrainz JSON: `releases[].{id,score,title,date,country,barcode,"artist-credit"[{name,joinphrase,artist{id,name,"sort-name"}}],"release-group"{id,"primary-type"},"label-info"[{label{name}}],media[{format,"track-count"}]}`; lookup: `media[].{position,format,tracks[{position,title,length}]}`)
- Test: `src/musicbrainz/__tests__/client.test.ts`, `src/musicbrainz/__tests__/mapRelease.test.ts`

**Interfaces:**
- Produces:

```ts
export type Fetch = typeof fetch;
export class NetworkError extends Error {}               // brak sieci, timeout, HTTP ≥ 500
export interface ReleaseCandidate {
  mbid: string; releaseGroupMbid: string | null; title: string; artistCredit: string;
  year: number | null; country: string | null; label: string | null; barcode: string | null;
  formats: string[];          // np. ['CD'], ['CD','CD'], ['12" Vinyl']
  trackCount: number; thumbnailUrl: string;   // https://coverartarchive.org/release/<mbid>/front-250
}
export function createMusicBrainzClient(opts?: { fetch?: Fetch; now?: () => number; sleep?: (ms: number) => Promise<void> }): {
  searchReleases(query: { text?: string; barcode?: string }): Promise<ReleaseCandidate[]>;   // limit 25
  getRelease(mbid: string): Promise<NewAlbum>;    // inc=recordings+artist-credits+labels+release-groups+media; source 'MUSICBRAINZ', bez bio i okładki
};
export function sortCandidates(c: ReleaseCandidate[]): ReleaseCandidate[];   // CD na górze, potem score z API
export function mapRelease(json: unknown): NewAlbum;
```

  - Zapytanie tekstowe: `release:"<text>" OR artist:"<text>"` (cudzysłowy i `\` w tekście escapowane); kod: `barcode:<k1> OR barcode:<k2>` z `normalizeBarcode` (nieprawidłowy kod → `[]` bez zapytania).
  - `format` w `NewAlbum`: `'VINYL'`, gdy którykolwiek nośnik ma „Vinyl” w nazwie, inaczej `'CD'`.
  - `year` z pierwszych 4 cyfr `date`.

- [ ] **Step 1: Testy** – fake `fetch` zwracający fixture i zapisujący URL-e/nagłówki:
  - `searchReleases po kodzie pyta o oba warianty i wysyła User-Agent` (`'724384260927'` → URL zawiera `barcode:724384260927 OR barcode:0724384260927`, `fmt=json`; nagłówek `User-Agent` jak w Global Constraints).
  - `nieprawidłowy kod zwraca [] bez zapytania`.
  - `mapuje kandydata: tytuł, artistCredit z joinphrase, rok, kraj, wytwórnia, formaty, miniatura`.
  - `sortCandidates stawia CD przed winylem`.
  - `kolejne zapytania czekają ≥ 1100 ms` (fałszywe `now`/`sleep`: dwa wywołania po sobie → `sleep` wywołany z wartością > 0 i suma odstępu ≥ 1100).
  - `HTTP 503 i odrzucony fetch dają NetworkError`.
  - `mapRelease` (fixture pełny): utwory z `discNo` = `media.position`, `lengthMs` = `length`, artyści z `mbid`, `releaseGroupMbid`, `label`, `barcode`.
  - `mapRelease` (fixture minimalny: bez daty, release-group, label-info, media) → `year: null`, `label: null`, `tracks: []`, bez wyjątku.
- [ ] **Step 2: Uruchom** `npx jest src/musicbrainz` – FAIL (brak modułów).
- [ ] **Step 3: Zaimplementuj** pliki z Interfaces (timeout zapytania 15 s przez `AbortController`).
- [ ] **Step 4: Uruchom** `npx jest src/musicbrainz` – PASS; `npm run typecheck && npm run lint`.
- [ ] **Step 5: Commit** `feat: klient MusicBrainz (wyszukiwanie, szczegóły wydania)`

### Task 2: Opis artysty z Wikipedii

**Files:**
- Create: `src/artistBio/artistBio.ts`, `src/artistBio/__fixtures__/` (artist-url-rels.json, wikidata-entity.json, wiki-summary-pl.json)
- Test: `src/artistBio/__tests__/artistBio.test.ts`

**Interfaces:**
- Consumes: klient MusicBrainz (kolejka 1/s dla zapytania o artystę), `Fetch`, `NetworkError`.
- Produces: `fetchArtistBio(artistMbid: string, deps: { mbFetchJson: (path: string) => Promise<unknown>; fetch: Fetch }): Promise<{ bio: string; bioLang: 'pl' | 'en'; bioSourceUrl: string } | null>`; dodaj do klienta MusicBrainz metodę `getArtistUrlRels(mbid): Promise<unknown>` (`artist/<mbid>?inc=url-rels`), żeby szła przez tę samą kolejkę.
  - Kroki: relacja `type === 'wikidata'` → QID z URL → `https://www.wikidata.org/wiki/Special:EntityData/<QID>.json` → `sitelinks.plwiki.title` lub `enwiki.title` → `https://<lang>.wikipedia.org/api/rest_v1/page/summary/<tytuł URL-encoded>` → `extract`, `content_urls.desktop.page`.

- [ ] **Step 1: Testy:** `zwraca polski opis, gdy jest plwiki`; `bez plwiki bierze enwiki z bioLang en`; `bez relacji wikidata zwraca null bez zapytań do Wikipedii`; `brak artykułu (404) zwraca null`; `błąd sieci zwraca null` (opis jest opcjonalny – nie blokuje dodania).
- [ ] **Step 2: Uruchom** `npx jest src/artistBio` – FAIL.
- [ ] **Step 3: Zaimplementuj.**
- [ ] **Step 4: Uruchom** – PASS; typecheck, lint.
- [ ] **Step 5: Commit** `feat: opis artysty z Wikipedii (pl, potem en)`

### Task 3: Okładki i składanie albumu do dodania

**Files:**
- Create: `src/covers/covers.ts`, `src/add/prepareAlbum.ts`
- Test: `src/covers/__tests__/covers.test.ts`, `src/add/__tests__/prepareAlbum.test.ts`

**Interfaces:**
- Produces:
  - `coverUrls(releaseMbid: string, releaseGroupMbid: string | null): string[]` – `front-500` wydania, potem grupy wydań.
  - `downloadCover(urls: string[], deps: { download: (url: string, fileName: string) => Promise<string | null> }): Promise<string | null>` – pierwsza udana, `null` gdy wszystkie zawiodą; `fileName` = `cover-<uuid>.jpg`.
  - `saveCoverFromDevice(uri: string): Promise<string>` i `deleteCoverFile(path: string | null): void` (expo-file-system, katalog `Paths.document/covers/`) – bez testów jednostkowych, sprawdzane ręcznie.
  - `prepareAlbum(mbid: string, deps: { mb: MusicBrainzClient; fetchBio: (artistMbid: string) => Promise<Bio | null>; downloadCover: (urls: string[]) => Promise<string | null> }): Promise<NewAlbum>` – szczegóły + opis każdego artysty z `mbid` + okładka.
- [ ] **Step 1: Testy:** `coverUrls zwraca wydanie, potem grupę`; `bez grupy tylko wydanie`; `downloadCover bierze pierwszą udaną`; `gdy obie 404 zwraca null`; `prepareAlbum uzupełnia bio i coverPath`; `prepareAlbum bez okładki i bez bio zwraca album z nullami`.
- [ ] **Step 2: Uruchom** – FAIL. **Step 3:** zaimplementuj (`download` na urządzeniu przez `File.downloadFileAsync` z `expo-file-system` – sprawdź API SDK 58 w dokumentacji). **Step 4:** PASS + typecheck/lint.
- [ ] **Step 5: Commit** `feat: pobieranie okładek i przygotowanie albumu do dodania`

### Task 4: Edycja albumu w repozytorium

**Files:**
- Modify: `src/shelf/repository.ts`, `src/shelf/types.ts`
- Create: `src/add/parseTracks.ts`
- Test: `src/shelf/__tests__/repository.test.ts` (dopisz), `src/add/__tests__/parseTracks.test.ts`

**Interfaces:**
- Produces:
  - `interface AlbumEdit { title: string; artistName?: string; year: number | null; label: string | null; notes: string | null; format: AlbumFormat; coverPath?: string | null; tracks?: TrackInput[] }`
  - `updateAlbum(db: ShelfDb, id: string, edit: AlbumEdit): void` – w transakcji; `tracks` podane → zastępuje wszystkie; `artistName` podane i album `MANUAL` → zmienia nazwę jedynego artysty albumu (dla `MUSICBRAINZ` ignorowane).
  - `parseTracks(text: string): TrackInput[]` – jedna linia = jeden utwór; puste linie pomijane; opcjonalny czas na końcu `m:ss` (np. `Intro 3:05`) → `lengthMs`; numeracja kolejna od 1.
- [ ] **Step 1: Testy:** `updateAlbum zmienia pola i zastępuje utwory`; `updateAlbum bez tracks zostawia utwory`; `parseTracks pomija puste linie i numeruje`; `parseTracks czyta czas m:ss z końca linii`.
- [ ] **Step 2–4:** FAIL → implementacja → PASS + typecheck/lint.
- [ ] **Step 5: Commit** `feat: edycja albumu i parsowanie listy utworów`

### Task 5: Ekrany dodawania, ręcznego dodania i edycji

**Files:**
- Create: `src/app/add/index.tsx` (wyszukiwanie), `src/app/add/release/[mbid].tsx` (podgląd + „Dodaj na półkę”), `src/app/add/manual.tsx`, `src/app/album/[id]/edit.tsx`
- Move: `src/app/album/[id].tsx` → `src/app/album/[id]/index.tsx` (+ przycisk „Edytuj” w nagłówku)
- Create: `src/add/components/SearchResults.tsx`, `src/add/components/AlbumForm.tsx`, `src/add/useMusicBrainz.ts` (jedna instancja klienta na aplikację)
- Modify: `src/app/index.tsx` (przycisk „Dodaj” w nagłówku), `src/app/album/[id]/index.tsx` (usuwa też plik okładki), `app.json` (plugin `expo-image-picker` z polskim opisem uprawnień)
- Test: `src/__tests__/SearchResults.test.tsx`, `src/__tests__/AlbumForm.test.tsx`

**Interfaces:**
- `SearchResults({ results, onSelect }: { results: ReleaseCandidate[]; onSelect: (mbid: string) => void })` – miniatura, tytuł, artysta, „rok · kraj · formaty · wytwórnia”; pusta lista → „Nic nie znaleziono” + przycisk „Dodaj ręcznie”.
- `AlbumForm({ initial, onSubmit, submitLabel }: { initial?: Partial<AlbumFormValues>; onSubmit: (v: AlbumFormValues) => void; submitLabel: string })`, `AlbumFormValues = { title: string; artistName: string; year: string; label: string; format: AlbumFormat; tracksText: string; notes: string; coverUri: string | null }`; walidacja: pusty tytuł → „Podaj tytuł”, pusty artysta → „Podaj artystę”, rok niebędący liczbą 1900–2100 → „Nieprawidłowy rok”; `onSubmit` tylko przy poprawnych danych.
- Ekran wyszukiwania: pole „Tytuł lub artysta”, pole „Kod kreskowy” (klawiatura numeryczna), przycisk „Szukaj”, spinner; `NetworkError` → „Brak połączenia z internetem. Możesz dodać płytę ręcznie.” + „Dodaj ręcznie”.
- Podgląd: `prepareAlbum` → `AlbumDetailsView`-podobny widok bez „Usuń” (użyj `AlbumDetailsView` z nowym opcjonalnym propem `onDelete?` – gdy brak, przycisku nie ma) + „Dodaj na półkę”; `DuplicateAlbumError` → „Ta płyta jest już na półce” + „Pokaż” (przejście do albumu); po dodaniu → `router.dismissTo('/')` lub odpowiednik SDK 58.
- [ ] **Step 1: Testy komponentów:** `SearchResults pokazuje meta i wybór`; `SearchResults pusty pokazuje Dodaj ręcznie`; `AlbumForm blokuje pusty tytuł i artystę z komunikatami`; `AlbumForm odrzuca rok 99`; `AlbumForm wysyła poprawne dane`; `AlbumDetailsView bez onDelete nie pokazuje Usuń`.
- [ ] **Step 2–4:** FAIL → implementacja → `npm test && npm run typecheck && npm run lint`; `expo export` android i web – sukces; `npm run web:preview` + Playwright: ręczne dodanie płyty → widoczna na półce → edycja tytułu → nowy tytuł na półce (sieć MusicBrainz niedostępna w chmurze – ekran wyszukiwania ma pokazać komunikat o braku połączenia).
- [ ] **Step 5: Commit** `feat: ekrany wyszukiwania, dodawania, ręcznego dodania i edycji`

### Task 6: Sprawdzenie na telefonie (ręczne, właściciel)

- [ ] Expo Go z internetem: wyszukaj „Abbey Road” → wybierz wydanie CD → podgląd z utworami, okładką i opisem po polsku → „Dodaj na półkę” → album z okładką na półce.
- [ ] Wpisz kod kreskowy z prawdziwej płyty → wynik → dodanie.
- [ ] Tryb samolotowy: wyszukiwanie pokazuje komunikat o braku sieci; „Dodaj ręcznie” z okładką z galerii działa; półka i dodane okładki widoczne offline.
