# Etap 2: baza SQLite i półka offline – plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lokalna baza SQLite (Drizzle) z modelem albumów, artystów i utworów, warstwa dostępu do półki, ekran półki (siatka) i szczegółów albumu działające offline, przykładowe dane do testów w trybie deweloperskim oraz profil EAS do budowy APK.

**Architecture:** Schemat Drizzle w `src/db/schema.ts`, migracje generowane przez `drizzle-kit` do `drizzle/`. Logika półki w `src/shelf/repository.ts` jako czyste funkcje przyjmujące `db: ShelfDb` (typ wspólny dla `expo-sqlite` w aplikacji i `better-sqlite3` w testach Jest – oba to synchroniczny SQLite w Drizzle). Aplikacja otwiera bazę w `src/db/client.ts`, uruchamia migracje w `src/app/_layout.tsx` (`useMigrations`) i przekazuje `db` przez kontekst React. Ekrany składają się z prezentacyjnych komponentów w `src/shelf/components/`, testowanych bez bazy.

**Tech Stack:** Expo SDK 58, `expo-sqlite ~58.0.18`, `drizzle-orm ^0.45`, `drizzle-kit ^0.31` (dev), `better-sqlite3` (dev, tylko testy), `babel-plugin-inline-import` (dev, import plików `.sql` migracji), `expo-crypto ~58.0.9` (UUID), `eas-cli` przez `npx`.

**Spec:** `docs/superpowers/specs/2026-12-12-shelfi-design.md`

## Global Constraints

- TypeScript strict, UI po polsku, routes w `src/app/`, logika w `src/<funkcja>/`, testy w `__tests__/`, alias `@/` → `src/`.
- Zależności przez `npx expo install` (w chmurze `EXPO_OFFLINE=1`); `better-sqlite3`, `drizzle-kit`, `babel-plugin-inline-import` jako devDependencies.
- Własne klucze UUID we wszystkich tabelach; `mbid` opcjonalne i unikalne, gdy jest.
- `format` ∈ {`CD`, `VINYL`}; `source` ∈ {`MUSICBRAINZ`, `MANUAL`}.
- Migracje nie mogą gubić danych (anty-cel specu); każda zmiana schematu = nowa migracja z `drizzle-kit generate`, nigdy edycja istniejącej.
- Żadnego dostępu do sieci w tym etapie; półka działa offline.
- Nazwa pliku bazy: `shelfi.db`.

## Review Focus

1. Dwa albumy tego samego artysty (to samo `mbid` artysty) – artysta zapisany raz, oba albumy go wskazują (test w Task 2).
2. Usunięcie albumu – jego utwory i powiązania znikają; artysta zostaje, jeśli ma inne albumy, i znika, jeśli był tylko przy tym (test w Task 2).
3. Dodanie albumu z `mbid`, który już jest na półce – błąd `DuplicateAlbumError`, a nie drugi rekord ani surowy wyjątek SQLite (test w Task 2).
4. Album ręczny bez `mbid` i artysta bez `mbid` – zapis działa, dwa ręczne albumy bez `mbid` nie kolidują na UNIQUE (test w Task 2).
5. Album bez okładki (`coverPath = null`) – siatka i szczegóły pokazują zastępczy kafelek z tytułem, nie pusty obraz (test w Task 3).

---

### Task 1: Schemat bazy i migracje

**Files:**
- Create: `src/db/schema.ts`, `src/db/types.ts`, `drizzle.config.ts`, `babel.config.js`, `metro.config.js`, `drizzle/` (wygenerowane)
- Modify: `package.json` (skrypt `db:generate`), `jest.config.js` (jeśli potrzebne dla `better-sqlite3`)
- Test: `src/db/__tests__/migrations.test.ts`, `src/db/__tests__/testDb.ts` (helper)

**Interfaces:**
- Produces:
  - tabele Drizzle: `artists`, `albums`, `albumArtists`, `tracks` (eksport z `src/db/schema.ts`), kolumny dokładnie wg specu:
    - `artists`: `id` text PK, `mbid` text UNIQUE NULL, `name` text NOT NULL, `sortName` text NULL, `type` text NULL, `country` text NULL, `lifeSpan` text NULL, `bio` text NULL, `bioLang` text NULL, `bioSourceUrl` text NULL, `updatedAt` integer (timestamp ms) NOT NULL
    - `albums`: `id` text PK, `mbid` text UNIQUE NULL, `releaseGroupMbid` text NULL, `source` text NOT NULL (`'MUSICBRAINZ' | 'MANUAL'`), `title` text NOT NULL, `year` integer NULL, `label` text NULL, `barcode` text NULL, `format` text NOT NULL default `'CD'` (`'CD' | 'VINYL'`), `coverPath` text NULL, `addedAt` integer NOT NULL, `notes` text NULL
    - `albumArtists`: `albumId` → `albums.id` ON DELETE CASCADE, `artistId` → `artists.id`, `position` integer NOT NULL, `joinPhrase` text NULL; PK (`albumId`, `position`)
    - `tracks`: `id` text PK, `albumId` → `albums.id` ON DELETE CASCADE, `discNo` integer NOT NULL default 1, `position` integer NOT NULL, `title` text NOT NULL, `lengthMs` integer NULL
  - `type ShelfDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>` w `src/db/types.ts`
  - `createTestDb(): ShelfDb` w `src/db/__tests__/testDb.ts` – `better-sqlite3` w pamięci, `PRAGMA foreign_keys = ON`, migracje z `drizzle/` przez `migrate` z `drizzle-orm/better-sqlite3/migrator`
  - skrypt `npm run db:generate` = `drizzle-kit generate`

- [ ] **Step 1: Zainstaluj** `EXPO_OFFLINE=1 npx expo install expo-sqlite expo-crypto drizzle-orm` oraz `npm i -D drizzle-kit better-sqlite3 @types/better-sqlite3 babel-plugin-inline-import`. Dodaj plugin `expo-sqlite` do `app.json` jeśli `expo install` tego nie zrobi.
- [ ] **Step 2: Konfiguracja** – `drizzle.config.ts` (`dialect: 'sqlite'`, `driver: 'expo'`, `schema: './src/db/schema.ts'`, `out: './drizzle'`); `babel.config.js` (`babel-preset-expo` + `['inline-import', { extensions: ['.sql'] }]`); `metro.config.js` (domyślny config Expo + `resolver.sourceExts.push('sql')`).
- [ ] **Step 3: Napisz test**

```ts
// src/db/__tests__/migrations.test.ts
import { sql } from 'drizzle-orm';
import { createTestDb } from './testDb';

test('migracje tworzą wszystkie tabele półki', () => {
  const db = createTestDb();
  const rows = db.all<{ name: string }>(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\_\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
  );
  expect(rows.map((r) => r.name)).toEqual(['album_artists', 'albums', 'artists', 'tracks']);
});

test('format albumu domyślnie CD', () => {
  const db = createTestDb();
  db.run(sql`INSERT INTO albums (id, source, title, added_at) VALUES ('a1', 'MANUAL', 'X', 0)`);
  expect(db.get<{ format: string }>(sql`SELECT format FROM albums WHERE id = 'a1'`)?.format).toBe('CD');
});
```

- [ ] **Step 4: Uruchom** `npx jest src/db` – Expected: FAIL (brak `testDb`/schematu/migracji).
- [ ] **Step 5: Zaimplementuj** `src/db/schema.ts` (nazwy kolumn w SQL w snake_case), `src/db/types.ts`, `testDb.ts`; wygeneruj migrację `npm run db:generate`.
- [ ] **Step 6: Uruchom** `npx jest src/db` – PASS; `npm run typecheck && npm run lint` – czysto.
- [ ] **Step 7: Commit** `feat: schemat SQLite i migracje Drizzle`

### Task 2: Repozytorium półki

**Files:**
- Create: `src/shelf/types.ts`, `src/shelf/repository.ts`, `src/db/id.ts`
- Test: `src/shelf/__tests__/repository.test.ts`

**Interfaces:**
- Consumes: `ShelfDb`, tabele z Task 1, `createTestDb()`.
- Produces (w `src/shelf/types.ts` i `src/shelf/repository.ts`):

```ts
export type AlbumFormat = 'CD' | 'VINYL';
export type AlbumSource = 'MUSICBRAINZ' | 'MANUAL';

export interface ArtistInput {
  mbid?: string | null; name: string; sortName?: string | null; type?: string | null;
  country?: string | null; lifeSpan?: string | null; bio?: string | null;
  bioLang?: string | null; bioSourceUrl?: string | null;
}
export interface TrackInput { discNo?: number; position: number; title: string; lengthMs?: number | null }
export interface NewAlbum {
  mbid?: string | null; releaseGroupMbid?: string | null; source: AlbumSource; title: string;
  year?: number | null; label?: string | null; barcode?: string | null; format?: AlbumFormat;
  coverPath?: string | null; notes?: string | null;
  artists: { artist: ArtistInput; joinPhrase?: string | null }[];   // kolejność = position
  tracks: TrackInput[];
}
export interface ShelfItem { id: string; title: string; artistCredit: string; year: number | null; coverPath: string | null; format: AlbumFormat }
export interface AlbumDetails extends ShelfItem {
  mbid: string | null; label: string | null; barcode: string | null; source: AlbumSource; notes: string | null; addedAt: number;
  artists: { id: string; mbid: string | null; name: string; bio: string | null; bioLang: string | null; bioSourceUrl: string | null; joinPhrase: string | null }[];
  tracks: { discNo: number; position: number; title: string; lengthMs: number | null }[];
}
export class DuplicateAlbumError extends Error { constructor(public readonly existingId: string) { super('Album jest już na półce'); } }

export function addAlbum(db: ShelfDb, album: NewAlbum, now?: number): string;          // zwraca id albumu; jedna transakcja
export function listShelf(db: ShelfDb): ShelfItem[];                                    // sort: artistCredit, potem year, potem title
export function getAlbum(db: ShelfDb, id: string): AlbumDetails | null;                 // tracks sort: discNo, position
export function deleteAlbum(db: ShelfDb, id: string): void;                             // usuwa też osieroconych artystów
```

  - `artistCredit` = nazwy artystów w kolejności `position` sklejone z ich `joinPhrase` (np. `"Simon & Garfunkel"`; brak `joinPhrase` między artystami → `", "`).
  - `newId(): string` w `src/db/id.ts` (`randomUUID` z `expo-crypto`).
  - Artysta z `mbid` – upsert po `mbid` (aktualizuje dane i `updatedAt`); artysta bez `mbid` – zawsze nowy rekord.

- [ ] **Step 1: Napisz testy** (każdy na świeżym `createTestDb()`; fabryka `sampleAlbum(overrides)` w pliku testu):
  - `addAlbum + getAlbum zwraca komplet danych z utworami w kolejności płyty` – album z 2 płytami (`discNo` 1 i 2), utwory podane w pomieszanej kolejności → `getAlbum(...).tracks` posortowane `[{1,1},{1,2},{2,1}]`.
  - `ten sam artysta (mbid) przy dwóch albumach zapisany raz` – po dwóch `addAlbum` z artystą `mbid: 'art-1'`: `SELECT count(*) FROM artists` = 1, oba `getAlbum(...).artists[0].id` równe.
  - `drugi album z tym samym mbid rzuca DuplicateAlbumError z id istniejącego` – `expect(() => addAlbum(db, sampleAlbum({ mbid: 'rel-1' }))).toThrow(DuplicateAlbumError)` i `error.existingId === firstId`; liczba albumów nadal 1.
  - `albumy ręczne bez mbid nie kolidują` – dwa `addAlbum({ source: 'MANUAL', mbid: null, artists: [{ artist: { name: 'X' } }] })` → `listShelf` ma 2 pozycje, `artists` ma 2 rekordy.
  - `artistCredit skleja artystów z joinPhrase` – `[{Simon, ' & '}, {Garfunkel}]` → `'Simon & Garfunkel'`; `[{A}, {B}]` bez joinPhrase → `'A, B'`.
  - `listShelf sortuje po artyście, roku, tytule` – dane: (`B`,1990,`Z`), (`A`,2000,`Y`), (`A`,1995,`X`) → tytuły `['X','Y','Z']`.
  - `deleteAlbum usuwa utwory i osieroconego artystę, zostawia współdzielonego` – artysta `art-1` przy albumach A i B, artysta `art-2` tylko przy A; `deleteAlbum(A)` → `getAlbum(A)` = `null`, `tracks` dla A = 0, `artists` zawiera `art-1`, nie zawiera `art-2`.
  - `getAlbum nieistniejącego id zwraca null`.
- [ ] **Step 2: Uruchom** `npx jest src/shelf` – Expected: FAIL (brak modułu).
- [ ] **Step 3: Zaimplementuj** `src/shelf/types.ts`, `src/shelf/repository.ts`, `src/db/id.ts` (`addAlbum` i `deleteAlbum` w `db.transaction`; duplikat sprawdzany zapytaniem przed insertem).
- [ ] **Step 4: Uruchom** `npx jest src/shelf` – PASS; potem `npm test`, `npm run typecheck`, `npm run lint`.
- [ ] **Step 5: Commit** `feat: repozytorium półki (dodawanie, lista, szczegóły, usuwanie)`

### Task 3: Ekrany półki i szczegółów + przykładowe dane

**Files:**
- Create: `src/db/client.ts`, `src/db/DbProvider.tsx`, `src/shelf/components/AlbumCover.tsx`, `src/shelf/components/ShelfGrid.tsx`, `src/shelf/components/AlbumDetailsView.tsx`, `src/shelf/sampleData.ts`, `src/app/album/[id].tsx`
- Modify: `src/app/_layout.tsx`, `src/app/index.tsx`
- Modify: `src/__tests__/home.test.tsx` → zastąp testami komponentów
- Test: `src/__tests__/ShelfGrid.test.tsx`, `src/__tests__/AlbumDetailsView.test.tsx`, `src/shelf/__tests__/sampleData.test.ts`

**Interfaces:**
- Consumes: `ShelfDb`, `addAlbum`, `listShelf`, `getAlbum`, `deleteAlbum`, `ShelfItem`, `AlbumDetails`, `NewAlbum`.
- Produces:
  - `db: ShelfDb` w `src/db/client.ts` (`drizzle(openDatabaseSync('shelfi.db', { enableChangeListener: true }), { schema })`, `PRAGMA foreign_keys = ON` przy otwarciu)
  - `DbProvider` (uruchamia `useMigrations(db, migrations)`; podczas migracji tekst „Przygotowuję półkę…”, przy błędzie „Nie udało się otworzyć półki” + komunikat) i hook `useDb(): ShelfDb`
  - `ShelfGrid({ items, onPress }: { items: ShelfItem[]; onPress: (id: string) => void })` – 2 kolumny, przy pustej liście tekst „Twoja półka jest pusta”
  - `AlbumCover({ title, coverPath, size }: { title: string; coverPath: string | null; size: number })` – obraz z `coverPath` albo zastępczy kafelek z tytułem
  - `AlbumDetailsView({ album, onDelete }: { album: AlbumDetails; onDelete: () => void })` – okładka, tytuł, `artistCredit`, rok, wytwórnia, format, lista utworów `"<position>. <title>"` + czas `m:ss` (gdy `lengthMs`), sekcja „O artyście” z `bio` (gdy jest), przycisk „Usuń z półki”
  - `sampleAlbums: NewAlbum[]` (3 albumy, w tym jeden z 2 płytami i jeden `MANUAL` bez okładki) i `seedSampleData(db: ShelfDb): number` (dodaje brakujące, pomija duplikaty, zwraca liczbę dodanych)
  - Ekran `index`: `ShelfGrid` z `listShelf(db)` (odświeżanie przy powrocie na ekran przez `useFocusEffect`), w `__DEV__` przycisk „Dodaj przykładowe płyty”
  - Ekran `album/[id]`: `AlbumDetailsView`; „Usuń z półki” pyta `Alert.alert` „Usunąć album z półki?” (Anuluj / Usuń), po usunięciu `router.back()`; nieistniejące id → „Nie znaleziono albumu”

- [ ] **Step 1: Napisz testy komponentów** (RNTL 14: `await render(...)`):
  - `ShelfGrid pokazuje pustą półkę` – `items: []` → „Twoja półka jest pusta”.
  - `ShelfGrid pokazuje tytuł i artystę, a dotknięcie wywołuje onPress z id` – `fireEvent.press(screen.getByText('Abbey Road'))` → `onPress` wywołane z `'a1'`.
  - `AlbumCover bez okładki pokazuje zastępczy kafelek z tytułem` – `coverPath: null` → widoczny tekst tytułu, brak elementu z `testID="album-cover-image"`.
  - `AlbumDetailsView pokazuje utwory z czasem m:ss` – utwór `lengthMs: 185000` → tekst „3:05”; utwór bez `lengthMs` → bez czasu.
  - `AlbumDetailsView pokazuje sekcję O artyście tylko gdy jest bio`.
  - `AlbumDetailsView: Usuń z półki wywołuje onDelete`.
  - `seedSampleData dodaje 3 albumy, a drugie wywołanie 0` (na `createTestDb()`).
- [ ] **Step 2: Uruchom** `npm test` – Expected: FAIL (brak komponentów).
- [ ] **Step 3: Zaimplementuj** komponenty, `sampleData.ts`, `client.ts`, `DbProvider.tsx`, ekrany; usuń stary `home.test.tsx`.
- [ ] **Step 4: Uruchom** `npm test && npm run typecheck && npm run lint` – czysto; `npx expo export --platform android` i `--platform web` – sukces (jeśli web nie wspiera `expo-sqlite` bez dodatkowej konfiguracji, dodaj ją wg dokumentacji Expo SDK 58 i zanotuj Ruling).
- [ ] **Step 5: Commit** `feat: ekran półki i szczegółów albumu na lokalnej bazie`

### Task 4: Profil EAS do budowy APK

**Files:**
- Create: `eas.json`
- Modify: `CLAUDE.md` (sekcja „Budowa APK”)

- [ ] **Step 1:** `eas.json` z profilami: `development` (`developmentClient: true`, `distribution: internal`), `preview` (`distribution: internal`, `android.buildType: "apk"`), `production` (`android.buildType: "app-bundle"`); `cli.appVersionSource: "remote"`.
- [ ] **Step 2:** `CLAUDE.md`: jak zbudować APK (`npx eas-cli@latest build -p android --profile preview`), że wymaga konta Expo i logowania (`npx eas-cli@latest login`) po stronie właściciela, i że dane w Expo Go i w APK są oddzielne (przeniesienie dopiero przez eksport/import w etapie 5).
- [ ] **Step 3: Weryfikacja** – `node -e "JSON.parse(require('fs').readFileSync('eas.json','utf8'))"` bez błędu; `npm test && npm run typecheck && npm run lint` – czysto.
- [ ] **Step 4: Commit** `chore: profile EAS (APK preview)`

### Task 5: Sprawdzenie na telefonie (ręczne, właściciel)

- [ ] Expo Go: pusta półka → „Dodaj przykładowe płyty” → 3 albumy w siatce → szczegóły z utworami → „Usuń z półki” → album znika. Zamknięcie i ponowne otwarcie aplikacji (także w trybie samolotowym) zachowuje półkę.
- [ ] Opcjonalnie: `eas login` i `eas build -p android --profile preview`, instalacja APK.
