# Etap 6: wydanie APK – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Podpisany stałym kluczem APK budowany w GitHub Actions i publikowany w GitHub Releases po tagu `vX.Y.Z`.

**Architecture:** `app.config.js` rozszerza `app.json` o wersję z `package.json` i `versionCode`. Plugin konfiguracji
dopisuje do wygenerowanego `android/app/build.gradle` podpis `release` ze zmiennych środowiskowych. Workflow:
`expo prebuild` → `gradlew assembleRelease` → artefakt CI (PR) albo Release (tag).

**Tech Stack:** Expo SDK 58 (prebuild, Gradle 9.4.1), GitHub Actions, JDK 17, `gh` w runnerze.

**Spec:** `docs/superpowers/specs/2026-12-12-etap-6-wydanie-apk-design.md`

## Global Constraints

- Klucz, hasła i base64 klucza tylko w sekretach GitHub; nigdy w repo, nigdy wypisywane w logach.
- `android/` nie trafia do repo (CNG); natywne zmiany tylko przez plugin.
- `package` `com.pietro555.shelfi` bez zmian.
- UI po polsku; TDD dla logiki (`versionCode`, modyfikacja gradle, wersja w User-Agent).
- Sekrety: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`; zmienne dla Gradle:
  `SHELFI_KEYSTORE_FILE`, `SHELFI_KEYSTORE_PASSWORD`, `SHELFI_KEY_ALIAS`; keystore PKCS12 (hasło klucza = hasło keystore).

## Review Focus

- Tag bez sekretów: workflow ma się zatrzymać z czytelnym błędem, a nie wydać APK z kluczem debug.
- Tag niezgodny z `package.json`: błąd przed budowaniem.
- Release już istnieje (utworzony w UI GitHuba): APK dołączany do niego, bez błędu.
- Ponowne zastosowanie pluginu (idempotencja) i zmiana szablonu gradle: plugin rzuca błąd, gdy nie znajdzie miejsca wstawienia.
- Wersja `1.2.100` lub nie-semver: `versionCode` rzuca błąd zamiast kolizji.

---

### Task 1: Wersja z `package.json`

**Files:** Create `plugins/versionCode.js`, `plugins/__tests__/versionCode.test.js`, `app.config.js`, `src/appVersion.ts`;
Modify `src/musicbrainz/client.ts` (+ test), `src/app/backup.tsx`, `jest.config.js` (jeśli `plugins/` poza `roots`).

**Interfaces:** Produces `versionCode(version: string): number` (CommonJS), `APP_VERSION: string` z `@/appVersion`.

- [ ] Test: `versionCode('1.0.0') === 10000`, `versionCode('2.3.4') === 20304`; `'1.2.100'`, `'1.0'`, `'1.0.0-beta'` → throw.
- [ ] RED, implementacja, GREEN.
- [ ] `app.config.js`: `({ config }) => ({ ...config, version, android: { ...config.android, versionCode: versionCode(version) }, plugins: [...config.plugins, './plugins/withReleaseSigning'] })`
      (plugin z Task 2; do tego czasu bez wpisu). Sprawdzenie: `npx expo config --type public` pokazuje version i versionCode.
- [ ] Test `client.test.ts`: `USER_AGENT` zawiera `Shelfi/${version z package.json}`; RED; `USER_AGENT` składany z `APP_VERSION`; GREEN.
- [ ] `backup.tsx`: stopka „Shelfi {APP_VERSION}”.
- [ ] Commit.

### Task 2: Plugin podpisu release

**Files:** Create `plugins/withReleaseSigning.js`, `plugins/__tests__/withReleaseSigning.test.js`,
fixture `plugins/__tests__/fixtures/build.gradle` (wycinek `signingConfigs`/`buildTypes` z prebuild SDK 58).

**Interfaces:** Produces `addReleaseSigning(gradle: string): string`; domyślny eksport = plugin `withAppBuildGradle`.

- [ ] Testy: wynik zawiera `signingConfigs.release` warunkowe na `SHELFI_KEYSTORE_FILE`, `storeType 'pkcs12'`;
      buildType `release` używa `System.getenv('SHELFI_KEYSTORE_FILE') ? signingConfigs.release : signingConfigs.debug`;
      `debug` nadal na `signingConfigs.debug`; dwukrotne zastosowanie = jednokrotne; brak kotwic → throw.
- [ ] RED, implementacja, GREEN; wpis pluginu w `app.config.js`.
- [ ] Sprawdzenie: `EXPO_OFFLINE=1 npx expo prebuild -p android --no-install` w kopii repo → `build.gradle` zawiera zmiany.
- [ ] Commit.

### Task 3: Workflow `Android APK`

**Files:** Create `.github/workflows/android.yml`; Modify `.gitignore` (`/android`).

- [ ] Wyzwalacze: `push: tags: ['v*']`, `pull_request` (ścieżki: workflow, `app.json`, `app.config.js`, `plugins/**`, `package*.json`), `workflow_dispatch`.
- [ ] Kroki: checkout, setup-node (`.nvmrc`), setup-java 17 temurin, `gradle/actions/setup-gradle`, `npm ci`;
      na tagu: tag == `v` + wersja z package.json, inaczej `::error::`; na tagu brak sekretu → `::error::` i exit 1;
      dekodowanie klucza do `$RUNNER_TEMP`; `expo prebuild -p android --no-install`;
      `./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`;
      `apksigner verify --print-certs` (odcisk SHA-256 w logu); nazwa `shelfi-X.Y.Z.apk`; `upload-artifact`;
      na tagu: `gh release upload --clobber` gdy Release istnieje, inaczej `gh release create --generate-notes`.
- [ ] `permissions: contents: write` tylko dla joba.
- [ ] Commit, push, PR; Expected: job zielony na PR, artefakt z APK (podpis debug).

### Task 4: Instrukcja

**Files:** Create `docs/wydanie.md`; Modify `CLAUDE.md` (sekcja „Budowa APK”).

- [ ] Klucz: wariant `keytool` (JDK/Android Studio) i `openssl` (Git Bash, `MSYS_NO_PATHCONV=1`); base64 (Git Bash / PowerShell);
      dodanie 3 sekretów; przechowywanie kopii klucza.
- [ ] Wydanie: podbicie `version` w `package.json` w PR, po merge'u Release w UI GitHuba z nowym tagiem `vX.Y.Z`.
- [ ] Instalacja i aktualizacja na telefonie, przeniesienie danych z Expo Go przez kopię.
- [ ] Commit.

## Final

`npm run typecheck && npm run lint && npm test`; CI i `Android APK` zielone na PR; recenzja gałęzi (opus).
