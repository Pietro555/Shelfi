# Etap 9: błąd po skanie i szybszy podgląd – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Komunikat błędu MusicBrainz z powodami wszystkich prób oraz podgląd wydania pokazywany od razu, z równoległym doładowaniem okładki, zdjęcia płyty i opisów artystów (znani artyści z bazy).

**Architecture:** Klient MB zbiera powody prób. `prepareAlbum` zastępuje para: `mb.getRelease` (szybko) + `loadExtras(album, deps, onPatch)` (wszystkie dodatki równolegle, każdy wynik jako „łatka” stosowana czystą funkcją `applyExtrasPatch`). Hook `useReleasePreview` trzyma album, stan doładowania i rejestr plików podglądu (sprzątanie także plików, które dotrą po wyjściu). Ekran podglądu używa hooka; „Dodaj” w trakcie doładowania czeka na koniec.

**Tech Stack:** Expo SDK 58, TS strict, Jest + RNTL 14 (`renderHook`/`render` asynchroniczne), Drizzle (sync).

**Spec:** docs/superpowers/specs/2026-12-13-etap-9-skan-i-szybkosc-design.md

## Global Constraints

- UI po polsku; teksty: „Pobieram okładkę i opis artysty…”, „Kończę pobieranie…”, „Dodaj na półkę”.
- Nie ruszać: src/shelf/repository.ts, schematu bazy, widoków półki, Ustawień, kv-store (równolegle etap 10).
- Bez nowych zależności. Limity czasu bez zmian (CAA 8 s, Wikipedia 10 s, MB 15 s).
- Przed zgłoszeniem: `npm run typecheck && npm run lint && npm test`.

## Review Focus

1. Wyjście z podglądu przed końcem doładowania: pliki, które dotrą później, muszą zostać skasowane (test w Task 3).
2. Zdjęcie znanego artysty z bazy nigdy nie trafia do rejestru plików podglądu (test w Task 2 i 3).
3. „Dodaj” w trakcie doładowania, potem wyjście z ekranu: płyta nie może zostać dodana po wyjściu (test w Task 3).
4. Ten sam artysta dwa razy w kredycie (np. „X feat. X”) – bez podwójnego pobierania pliku, który potem wycieka (Task 2: jedno pobranie na mbid).
5. Błąd w jednym dodatku (wyjątek z downloadCover) nie blokuje pozostałych ani końca doładowania (Task 2).

---

### Task 1: Powody wszystkich prób w błędzie MusicBrainz

**Files:** Modify `src/musicbrainz/client.ts`; Test `src/musicbrainz/__tests__/client.test.ts`

- [ ] Test: 3× odrzucony fetch z różnymi komunikatami (`'A'`, `'B'`, `'C'`) → `NetworkError` z message zawierającym `próba 1:`, `A`, `próba 2:`, `B`, `próba 3:`, `C`. Test: 3× ten sam błąd → message `3 próby: Brak połączenia z internetem (A)` (bez powtarzania).
- [ ] Uruchom, FAIL.
- [ ] W `getJson` zbieraj `e.message` każdej nieudanej próby NetworkError; po ostatniej rzuć `new NetworkError(...)` w powyższym formacie (identyczne powody → `${n} próby: <powód>`, inaczej `próba i: <powód>` złączone `; `).
- [ ] PASS + cały plik testów klienta; commit.

### Task 2: Dodatki wydania równolegle + znani artyści

**Files:** Create `src/add/releaseExtras.ts`, `src/add/knownArtist.ts`; Test `src/add/__tests__/releaseExtras.test.ts`, `src/add/__tests__/knownArtist.test.ts`; Delete `src/add/prepareAlbum.ts` + test (zastąpione); Modify `src/add/services.ts`.

**Interfaces – Produces:**
```ts
// knownArtist.ts
export interface KnownArtist { bio: string; bioLang: string | null; bioSourceUrl: string | null; imagePath: string | null }
export function findKnownArtist(db: ShelfDb, mbid: string): KnownArtist | null // tylko gdy bio niepuste
// releaseExtras.ts
export type ExtrasPatch =
  | { kind: 'cover'; path: string | null }
  | { kind: 'disc'; path: string | null }
  | { kind: 'artist'; mbid: string; bio: string; bioLang: string | null; bioSourceUrl: string | null; imagePath: string | null };
export interface ExtrasDeps {
  knownArtist: (mbid: string) => KnownArtist | null;
  fetchBio: (mbid: string) => Promise<ArtistBio | null>;
  downloadArtistImage: (url: string) => Promise<string | null>;
  downloadCover: (urls: string[]) => Promise<string | null>;
  findDiscImage: (mbid: string) => Promise<string | null>;
  downloadDiscImage: (url: string) => Promise<string | null>;
}
/** Uruchamia wszystkie dodatki naraz; każdy wynik → onPatch + onFile dla pliku POBRANEGO (nie z bazy). Nigdy nie odrzuca. */
export function loadExtras(album: NewAlbum, deps: ExtrasDeps, on: { patch: (p: ExtrasPatch) => void; file: (path: string) => void }): Promise<void>
export function applyExtrasPatch(album: NewAlbum, p: ExtrasPatch): NewAlbum // niemutująco; artist → wszyscy z tym mbid
// services.ts
export function loadRelease(mbid: string): Promise<NewAlbum> // = musicBrainz.getRelease
export function extrasDeps(db: ShelfDb): ExtrasDeps
```

- [ ] Testy `findKnownArtist` na `createTestDb()` (dodaj album z artystą przez `addAlbum`): z bio → dane z bazy; bez bio → null; nieznany mbid → null.
- [ ] Testy `loadExtras`: (a) okładka, płyta i bio startują zanim którekolwiek się skończy (deferred promises; wszystkie trzy wywołane przed resolve); (b) znany artysta → `fetchBio` nie wołane, patch z danymi z bazy, `file` NIE wołane dla jego zdjęcia; (c) nowy artysta z imageUrl → patch z imagePath i `file` z tą ścieżką; (d) ten sam mbid dwa razy → jedno `fetchBio`, jedno pobranie; (e) `downloadCover` rzuca → patch cover null, reszta działa, promise się rozwiązuje; (f) brak płyty (findDiscImage null) → patch disc null; (g) artysta bez mbid → brak patcha. Testy `applyExtrasPatch`: cover/disc/artist ustawiają pola, nie mutują wejścia.
- [ ] FAIL → implementacja → PASS. Okładka: `downloadCover(coverUrls(album.mbid, album.releaseGroupMbid))`; płyta: błąd = null (jak `downloadDisc` dziś); bio: błąd zdjęcia = imagePath null.
- [ ] Usuń `prepareAlbum.ts` i jego test, `services.ts`: `loadRelease`, `extrasDeps(db)` (knownArtist przez `findKnownArtist(db, …)`); typecheck; commit.

### Task 3: Hook podglądu z rejestrem plików

**Files:** Create `src/add/useReleasePreview.ts`; Test `src/__tests__/useReleasePreview.test.tsx`; Delete `src/add/usePreviewCoverCleanup.ts`, `src/add/previewFiles.ts` + ich testy (zastąpione).

**Interfaces – Produces:**
```ts
export function useReleasePreview(mbid: string, deps: {
  loadRelease: (mbid: string) => Promise<NewAlbum>;
  loadExtras: (album: NewAlbum, on: { patch: (p: ExtrasPatch) => void; file: (path: string) => void }) => Promise<void>;
  deleteFile: (path: string) => void;
}): {
  album: NewAlbum | null; error: unknown; extrasLoading: boolean;
  /** Czeka na koniec doładowania i zwraca aktualny album; null, gdy ekran już zamknięto. */
  waitForExtras: () => Promise<NewAlbum | null>;
  markAdded: () => void;
}
```

- [ ] Testy (renderHook, deferred promises): album widoczny przed końcem dodatków, `extrasLoading` true→false; łatki stosowane po kolei; unmount bez markAdded → `deleteFile` dla każdego zarejestrowanego pliku; plik zarejestrowany PO unmount → skasowany od razu; po `markAdded` + unmount → nic nie kasuje; `waitForExtras` po unmount w trakcie → null; błąd `loadRelease` → `error`.
- [ ] FAIL → implementacja (refy: files, added, disposed, latest album; stan dla renderu) → PASS; commit.

### Task 4: Ekran podglądu

**Files:** Modify `src/app/add/release/[mbid].tsx`; Test `src/__tests__/ReleasePreviewScreen.test.tsx`

- [ ] Testy ekranu (jest.mock `@/add/services`, `expo-router`, baza testowa jak w innych testach ekranów): tytuł widać, gdy dodatki trwają, oraz tekst „Pobieram okładkę i opis artysty…”; naciśnięcie „Dodaj na półkę” w trakcie → przycisk „Kończę pobieranie…”, po zakończeniu dodatków płyta w bazie z okładką i `router.dismissTo('/')`; duplikat jak dziś.
- [ ] FAIL → ekran na `useReleasePreview(mbid, …)` z `deleteFile: deleteCoverFile`; linia doładowania w `actions` (bez zmian w AlbumDetailsView); `add` czeka `waitForExtras()`, null = nic → PASS.
- [ ] `npm run typecheck && npm run lint && npm test`; commit.

## Zakończenie

- [ ] Eksport Android: `EXPO_OFFLINE=1 npx expo export --platform android --output-dir /tmp/exp` → bez błędów.
- [ ] Recenzja całej gałęzi (opus), poprawki ważnych uwag z testem, PR.
