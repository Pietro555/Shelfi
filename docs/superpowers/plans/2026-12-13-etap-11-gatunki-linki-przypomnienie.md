# Etap 11: gatunki, linki, przypomnienie – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gatunki płyt (MusicBrainz, maks. 3, edytowalne, uzupełnianie), przyciski Spotify/YouTube, lokalne przypomnienie o kopii zapasowej.

**Architecture:** Migracja 0003 (`genres` JSON, `spotify_url`, `youtube_url`, `updated_at`). Logika jako czyste funkcje (`src/musicbrainz/genres.ts`, `src/musicbrainz/streamingLinks.ts`, `src/listen/listenLinks.ts`, `src/backupReminder/*`) + cienkie ekrany. Uzupełnianie jak `fillMissingDiscImages`.

**Tech Stack:** Expo SDK 58, expo-notifications ~58.1.11 (tylko lokalne), Drizzle, Jest.

**Spec:** docs/superpowers/specs/2026-12-13-etap-11-gatunki-linki-przypomnienie-design.md

## Global Constraints

- UI po polsku; maks. 3 gatunki; nazwy gatunków w oryginale. Bez kluczy API. MB przez istniejącego klienta (kolejka 1/s).
- `npm run db:generate` dla migracji, nie edytować istniejących; `migrationSafety.test.ts` aktualizować.
- Każda nowa przewijana lista: `useBottomPadding`. Zmiany w plikach etapu 10 (repository.ts, Ustawienia) – małe, lokalne.

## Review Focus

1. Stara kopia (v1/v2) bez nowych pól importuje się bez błędów (`genres` null). Test w Task 2.
2. Gatunki wpisane ręcznie: spacje, puste elementy, duplikaty, >3 → oczyszczone. Test w Task 4.
3. Uzupełnianie: błąd sieci jednej płyty nie zatrzymuje reszty i płyta zostaje z `genres = null` (do ponowienia). Test w Task 5.
4. Przypomnienie: brak zgody na powiadomienia → włącznik wyłączony, nic nie zaplanowane. Test w Task 6.
5. Brak zmian od kopii → zaplanowane przypomnienie anulowane. Test w Task 6.

---

### Task 1: Schemat i repozytorium
Migracja (4 kolumny), typy (`NewAlbum`, `AlbumDetails`, `AlbumEdit`: `genres: string[] | null`, `spotifyUrl`, `youtubeUrl`), `addAlbum`/`getAlbum`/`updateAlbum` (edycja ustawia `updatedAt = now`), `migrationSafety`. Testy repozytorium: zapis/odczyt gatunków i linków, `updatedAt` po edycji.

### Task 2: Kopia v3
Eksport v3 z nowymi polami; `parseBackup` przyjmuje 1–3, waliduje `genres` (tablica stringów albo null) i adresy (https albo null); import zapisuje. Testy: v3 w obie strony, v2 bez pól → null, złe `genres` → błąd.

### Task 3: MusicBrainz – gatunki i linki
`getRelease` z `inc` + `genres url-rels`; `mapRelease` ustawia `genres` (z wydania) i linki (`streamingLinks(relations)`); `client.getReleaseGroupGenres(rgid): Promise<MbGenre[]>`; `topGenres(lists: MbGenre[][], max=3): string[]` (suma głosów, malejąco, remis alfabetycznie). Podgląd: nowa łatka `{kind:'genres', genres}` w `loadExtras` (grupa wydań, scalona z gatunkami wydania; błąd = bez zmian). Testy jednostkowe dla każdego.

### Task 4: Szczegóły i edycja
`AlbumDetailsView`: chipsy gatunków, przyciski „Spotify”/„YouTube” (`listenLinks(album)` → `{spotify, youtube}`: bezpośredni albo wyszukiwanie `artysta tytuł`), `Linking.openURL`. Formularz: pole „Gatunki” (`parseGenres(text)`: trim, bez pustych, bez duplikatów bez względu na wielkość liter, maks. 3). Testy: `listenLinks`, `parseGenres`, render chipsów/przycisków.

### Task 5: Uzupełnij gatunki i linki
`fillMissingDetails(db, deps)` dla płyt MUSICBRAINZ z `genres = null`: wydanie (gatunki + linki) + grupa wydań → zapis; raport `{updated, failed, lastError}`; komunikat. Karta w `/backup` z postępem. Testy: zapis, błąd jednej płyty, pomijanie ręcznych i już sprawdzonych.

### Task 6: Przypomnienie o kopii
`src/backupReminder/`: ustawienia w kv (`enabled`, `interval: 'week'|'month'`), stan kopii (`count`, `lastChange`, `at`); `collectionStamp(db)`; `planReminder({settings, backup, stamp, now})` → `Date | null`; `syncReminder(...)` (anuluje i planuje przez wstrzyknięty scheduler); wywołanie przy starcie i przejściu w tło (`_layout`), zapis stanu po kopii; Ustawienia: włącznik + wybór okresu, prośba o zgodę; stuknięcie → `/backup`. Testy czystych funkcji + odmowa zgody.

## Zakończenie
`npm run typecheck && npm run lint && npm test`, eksport Android, recenzja gałęzi (opus), PR.
