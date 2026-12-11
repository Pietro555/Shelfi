# Etap 1: szkielet aplikacji Shelfi – plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uruchamialny w Expo Go szkielet Shelfi z TypeScript strict, routingiem, lintem, testami, CI i `CLAUDE.md`, plus pierwszy przetestowany moduł logiki (normalizacja kodów kreskowych).

**Architecture:** Projekt Expo w katalogu głównym repo, Expo Router (`app/`), logika domenowa w `src/` podzielona według funkcji (`src/barcode/`, później `src/db/`, `src/musicbrainz/`). Testy Jest (`jest-expo`) obok kodu w `__tests__`. CI w GitHub Actions uruchamia `typecheck`, `lint`, `test`.

**Tech Stack:** Expo SDK 58 (aktualne w dniu planu; sprawdź `npm view expo version`), React Native, TypeScript strict, Expo Router, ESLint (`eslint-config-expo`), Jest + `jest-expo` + `@testing-library/react-native`, Node 22, npm.

**Spec:** `docs/superpowers/specs/2026-12-12-shelfi-design.md`

## Global Constraints

- Platforma: Android; testy ręczne w Expo Go na telefonie właściciela.
- TypeScript `strict: true`.
- Język UI: polski.
- Dane wyłącznie lokalnie; żadnego serwera, żadnych tokenów/sekretów w repo.
- Nazwa aplikacji: `Shelfi`, slug `shelfi`, Android package `com.pietro555.shelfi`.
- Menedżer pakietów: npm (`package-lock.json` w repo), CI na Node 22.
- Zależności instalować przez `npx expo install`, żeby wersje pasowały do SDK.

## Review Focus

1. Kod UPC-A (12 cyfr) zwrócony przez skaner jako EAN-13 z wiodącym `0` – oba warianty muszą dać ten sam zestaw kandydatów (test w Task 2).
2. Kod ze spacjami/myślnikami wpisany ręcznie (`5 099750 442227`) – ma być oczyszczony, nie odrzucony (test w Task 2).
3. Kod z błędną cyfrą kontrolną lub nie-cyfrą – ma zwrócić `null`, nie rzucić wyjątkiem (test w Task 2).
4. Świeży klon repo: `npm ci && npm test` musi przejść bez dodatkowych kroków (weryfikacja w Task 3 przez CI).
5. Ekran startowy na telefonie bez internetu – musi się renderować (nic w etapie 1 nie sięga do sieci; test renderu w Task 1).

---

### Task 1: Projekt Expo z routingiem, lintem i testami

**Files:**
- Create: `package.json`, `app.json`, `tsconfig.json`, `eslint.config.js`, `jest.config.js`, `.gitignore`
- Create: `app/_layout.tsx`, `app/index.tsx`
- Test: `app/__tests__/index.test.tsx`

**Interfaces:**
- Produces: skrypty npm `start`, `android`, `web`, `typecheck` (`tsc --noEmit`), `lint` (`expo lint`), `test` (`jest`); alias importu `@/*` → `src/*` w `tsconfig.json` i Jest.

- [ ] **Step 1: Wygeneruj projekt** `npx create-expo-app@latest shelfi-tmp --template blank-typescript`, przenieś zawartość do katalogu głównego repo (bez nadpisywania `docs/`), usuń `shelfi-tmp`. W `app.json`: `name: "Shelfi"`, `slug: "shelfi"`, `android.package: "com.pietro555.shelfi"`, `scheme: "shelfi"`.
- [ ] **Step 2: Dodaj Expo Router** `npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar`; `"main": "expo-router/entry"` w `package.json`; usuń `App.tsx`/`index.ts`.
- [ ] **Step 3: Dodaj narzędzia** `npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev`, `npx expo lint` (tworzy `eslint.config.js`). `jest.config.js`: `preset: 'jest-expo'`, `moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' }`. `tsconfig.json`: `strict: true`, `paths: { "@/*": ["src/*"] }`.
- [ ] **Step 4: Napisz test renderu ekranu startowego**

```tsx
// app/__tests__/index.test.tsx
import { render, screen } from '@testing-library/react-native';
import Home from '../index';

test('ekran startowy pokazuje nazwę aplikacji i pustą półkę', () => {
  render(<Home />);
  expect(screen.getByText('Shelfi')).toBeOnTheScreen();
  expect(screen.getByText('Twoja półka jest pusta')).toBeOnTheScreen();
});
```

- [ ] **Step 5: Uruchom** `npm test` – oczekiwane: FAIL (brak `app/index.tsx`).
- [ ] **Step 6: Zaimplementuj** `app/_layout.tsx` (`Stack` z tytułem „Shelfi”) i `app/index.tsx` (domyślny eksport `Home`, nagłówek tekstowy „Shelfi” i tekst „Twoja półka jest pusta”).
- [ ] **Step 7: Weryfikacja** `npm run typecheck && npm run lint && npm test` – wszystko przechodzi; `npx expo export --platform android` kończy się sukcesem (dowód, że bundel się buduje).
- [ ] **Step 8: Commit** `git commit -m "feat: szkielet Expo z routerem, lintem i testami"`

### Task 2: Normalizacja kodów kreskowych

**Files:**
- Create: `src/barcode/normalize.ts`
- Test: `src/barcode/__tests__/normalize.test.ts`

**Interfaces:**
- Produces: `normalizeBarcode(raw: string): string[] | null` – zwraca listę kandydatów do wyszukania w MusicBrainz (oczyszczony kod + wariant UPC-A/EAN-13), albo `null` dla nieprawidłowego kodu. Używane w etapie 4 (skaner) i 3 (wyszukiwanie po kodzie wpisanym ręcznie).

- [ ] **Step 1: Napisz testy**

```ts
import { normalizeBarcode } from '../normalize';

test('EAN-13 z wiodącym 0 daje też wariant UPC-A', () => {
  expect(normalizeBarcode('0724384260927')).toEqual(['0724384260927', '724384260927']);
});
test('UPC-A daje też wariant EAN-13', () => {
  expect(normalizeBarcode('724384260927')).toEqual(['724384260927', '0724384260927']);
});
test('EAN-13 bez wiodącego 0 daje jeden kandydat', () => {
  expect(normalizeBarcode('5099750442227')).toEqual(['5099750442227']);
});
test('usuwa spacje i myślniki', () => {
  expect(normalizeBarcode(' 5 099750-442227 ')).toEqual(['5099750442227']);
});
test('zła cyfra kontrolna → null', () => {
  expect(normalizeBarcode('5099750442228')).toBeNull();
});
test('litery, pusty napis i zła długość → null', () => {
  expect(normalizeBarcode('50997504422AB')).toBeNull();
  expect(normalizeBarcode('')).toBeNull();
  expect(normalizeBarcode('12345')).toBeNull();
});
```

- [ ] **Step 2: Uruchom** `npx jest src/barcode` – oczekiwane: FAIL (moduł nie istnieje).
- [ ] **Step 3: Zaimplementuj** `normalizeBarcode` w `src/barcode/normalize.ts`: usuń `\s` i `-`; akceptuj tylko 12 lub 13 cyfr; sprawdź cyfrę kontrolną GTIN (wagi 3/1 od prawej, bez cyfry kontrolnej); pierwszy kandydat to oczyszczony kod, drugi (jeśli jest) to wariant z dodanym/usuniętym wiodącym `0`.
- [ ] **Step 4: Uruchom** `npx jest src/barcode` – PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: normalizacja kodów EAN-13/UPC-A"`

### Task 3: CI, CLAUDE.md i hook sesji

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `CLAUDE.md`
- Create: `.claude/settings.json`, `.claude/hooks/session-start.sh`

**Interfaces:**
- Consumes: skrypty `typecheck`, `lint`, `test` z Task 1.

- [ ] **Step 1: Workflow CI** – wyzwalacze `push` na `main` i `pull_request`; `ubuntu-latest`, `actions/setup-node` z `node-version: 22` i `cache: npm`; kroki `npm ci`, `npm run typecheck`, `npm run lint`, `npm test -- --ci`.
- [ ] **Step 2: `CLAUDE.md`** – krótko: cel aplikacji (1 zdanie + link do specu), stack, polecenia (`npm start`, `npm test`, `npm run typecheck`, `npm run lint`), struktura (`app/` ekrany, `src/<funkcja>/` logika, testy w `__tests__`), zasady: TS strict, UI po polsku, TDD dla logiki, zależności tylko przez `npx expo install`, brak sekretów, MusicBrainz 1 zapytanie/s z User-Agent `Shelfi/<wersja> ( https://github.com/Pietro555/Shelfi )`, każdy etap jako PR.
- [ ] **Step 3: Hook SessionStart** – `session-start.sh` uruchamia `npm ci` tylko gdy `CLAUDE_CODE_REMOTE=true`; zarejestrowany w `.claude/settings.json` (`hooks.SessionStart`). Plik wykonywalny (`chmod +x`).
- [ ] **Step 4: Weryfikacja** – `bash .claude/hooks/session-start.sh` z `CLAUDE_CODE_REMOTE=true` kończy się kodem 0; po pushu workflow CI na PR jest zielony.
- [ ] **Step 5: Commit** `git commit -m "chore: CI, CLAUDE.md i hook instalujący zależności"`

### Task 4: Sprawdzenie na telefonie (ręczne, właściciel)

- [ ] **Step 1:** Właściciel na swoim komputerze: `git pull`, `npm ci`, `npx expo start`, skan QR w Expo Go na Androidzie.
- [ ] **Step 2:** Oczekiwane: ekran z nagłówkiem „Shelfi” i tekstem „Twoja półka jest pusta”, także w trybie samolotowym (po załadowaniu bundla).
