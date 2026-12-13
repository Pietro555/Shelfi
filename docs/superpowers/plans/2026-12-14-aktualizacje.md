# Aktualizacje aplikacji – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplikacja sama sprawdza GitHub Releases i prowadzi do pobrania nowszego APK.

**Architecture:** Czysta logika w `src/update/` (porównanie wersji, klient GitHub z wstrzykiwanym `fetch`, sprawdzanie z
pamięcią w `KeyValueStore`), stan w pamięci z `useSyncExternalStore` współdzielony przez półkę i Ustawienia; start
sprawdzania w `_layout.tsx`.

**Tech Stack:** Expo SDK 58, TS strict, `expo-sqlite/kv-store`, `expo-linking`/`Linking` z RN, Jest + RNTL 14.

**Spec:** `docs/superpowers/specs/2026-12-14-aktualizacje-design.md`

## Global Constraints

- UI po polsku. Bez nowych zależności i uprawnień. Bez tokenów.
- URL: `https://api.github.com/repos/Pietro555/Shelfi/releases/latest`, nagłówki `Accept: application/vnd.github+json`,
  `User-Agent: Shelfi/<APP_VERSION> ( https://github.com/Pietro555/Shelfi )`.
- Automatycznie maks. raz na 24 h; klucz kv `shelfi.updateCheck` = JSON `{ at: number, release: LatestRelease | null }`.
- Błąd = cicho, bez zapisu.

## Review Focus

- Tag z `v`, bez `v`, `1.10.0` vs `1.9.0` (liczbowo, nie tekstowo) – testy w Task 1.
- Wydanie bez zasobu `.apk` → link do `html_url` – test w Task 2.
- 403 limitu / 404 (repo prywatne) / brak sieci → `null`, nic nie zapisane – testy w Task 2 i 3.
- Po aktualizacji zapamiętane wydanie == bieżąca wersja → brak kropki – test w Task 3.
- Uszkodzony JSON w kv → traktowany jak brak – test w Task 3.

---

### Task 1: Porównanie wersji

**Files:** Create `src/update/version.ts`, Test `src/update/__tests__/version.test.ts`

**Interfaces – Produces:** `parseVersion(s: string): [number, number, number] | null` (akceptuje opcjonalne `v`),
`isNewerVersion(candidate: string, current: string): boolean` (false, gdy któraś nieprawidłowa).

- [ ] Test: `parseVersion('v1.2.3')` → `[1,2,3]`; `'1.2'`, `'abc'`, `'1.2.3-beta'` → `null`;
  `isNewerVersion('v1.10.0','1.9.0')` true; `('1.2.0','1.2.0')` false; `('1.1.9','1.2.0')` false; `('x','1.0.0')` false.
- [ ] Uruchom `npx jest src/update/__tests__/version.test.ts` → FAIL; zaimplementuj; → PASS; commit.

### Task 2: Klient GitHub

**Files:** Create `src/update/githubRelease.ts`, Test `src/update/__tests__/githubRelease.test.ts`

**Interfaces – Produces:** `interface LatestRelease { version: string; url: string }` (version bez `v`, url = APK albo strona),
`fetchLatestRelease(fetchFn?: typeof fetch): Promise<LatestRelease | null>` – `null` przy błędzie sieci, `!ok`,
złym JSON albo nieprawidłowym tagu. `RELEASES_URL` eksportowany.

- [ ] Testy: odpowiedź `{tag_name:'v1.3.0', html_url, assets:[{name:'shelfi-1.3.0.apk', browser_download_url:A}]}` →
  `{version:'1.3.0', url:A}` i wywołanie z `RELEASES_URL` oraz nagłówkiem `User-Agent` zawierającym `Shelfi/`;
  bez `.apk` → `url: html_url`; status 403 → `null`; `fetch` odrzuca → `null`; `tag_name: 'nightly'` → `null`.
- [ ] FAIL → implementacja → PASS → commit.

### Task 3: Sprawdzanie z pamięcią i stan

**Files:** Create `src/update/updateCheck.ts`, `src/update/updateState.ts`; Test `src/update/__tests__/updateCheck.test.ts`

**Interfaces – Produces:**
- `type UpdateInfo = { available: LatestRelease | null }`
- `loadCachedUpdate(store, currentVersion): LatestRelease | null` – zapamiętane wydanie tylko jeśli nowsze.
- `checkForUpdate(opts: { store: KeyValueStore | null; currentVersion: string; fetchRelease?: () => Promise<LatestRelease | null>; now?: number; force?: boolean }): Promise<{ status: 'available'; release: LatestRelease } | { status: 'none' } | { status: 'error' }>`
  – bez `force` i z `at` młodszym niż 24 h: wynik z pamięci bez sieci; po udanym pobraniu zapis `{at: now, release}`.
- `updateState`: `getUpdate(): LatestRelease | null`, `setUpdate(r)`, `subscribe(l)`, hook `useAvailableUpdate()`;
  `runStartupUpdateCheck(store, currentVersion, fetchRelease?)` – ustawia z pamięci od razu, potem `checkForUpdate`.
- [ ] Testy: świeże `at` → `fetchRelease` niewołany, wynik z pamięci; stare `at` → woła i zapisuje; `force` woła mimo
  świeżego; `fetchRelease` → `null` → `status:'error'`, kv bez zmian; zapamiętane `1.2.0` przy bieżącej `1.2.0` → `none`;
  kv `'{zły'` → woła sieć; `store: null` → woła sieć bez zapisu.
- [ ] FAIL → implementacja → PASS → commit.

### Task 4: UI – kropka na półce, karta w Ustawieniach, start, docs

**Files:** Modify `src/ui/HeaderIcon.tsx` (prop `badge?: boolean`, kropka 8 px w `colors.accent`, etykieta dostępności
`"<label>, dostępna aktualizacja"`), `src/app/index.tsx`, `src/app/settings.tsx`, `src/app/_layout.tsx`
(`useStartupUpdateCheck()` z `src/update/useStartupUpdateCheck.ts`), `docs/wydanie.md`, `CLAUDE.md`.
Create `src/update/UpdateCard.tsx`. Test `src/__tests__/UpdateCard.test.tsx`.

**Interfaces – Consumes:** Task 3. `UpdateCard({ check, openUrl }: { check?: () => ReturnType<typeof checkForUpdate>; openUrl?: (url: string) => void })`.

- [ ] Testy `UpdateCard`: przy `setUpdate({version:'9.0.0',url:U})` tekst „Dostępna wersja 9.0.0”, „Pobierz” woła
  `openUrl(U)`; „Sprawdź aktualizacje” → `none` pokazuje „Masz najnowszą wersję”; → `error` pokazuje
  „Nie udało się sprawdzić. Spróbuj później.”; w trakcie przycisk ma etykietę „Sprawdzam…” i jest wyłączony.
- [ ] Zaimplementuj kartę (w sekcji O aplikacji pod tekstem wersji), kropkę i hook startu (pomija web? nie – działa
  wszędzie; błędy połykane). Istniejące testy `SettingsScreen`/`ShelfScreen` muszą przejść (mock `@/update/...` gdy trzeba).
- [ ] `docs/wydanie.md`: sekcja „Aktualizacja u użytkownika” + wymóg publicznego repo; `CLAUDE.md`: 1 linia o `src/update/`.
- [ ] `npm run typecheck && npm run lint && npm test` → zielone; commit.
