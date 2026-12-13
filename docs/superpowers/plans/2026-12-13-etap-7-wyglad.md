# Etap 7: wygląd, motywy i logo – plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cztery motywy (auto/jasny/ciemny/różowy) z jednego zestawu tokenów, ikony w nawigacji, ekran Ustawienia, logo „Półka” jako ikona i splash.

**Architecture:** `src/theme/` – palety i tokeny (`themes.ts`), czysta funkcja `resolveTheme(choice, system)`, zapis wyboru
(`themeStorage.ts`, `expo-sqlite/kv-store`), `ThemeProvider` + `useTheme()`. Ekrany i komponenty biorą kolory z `useTheme()`
(style tworzone przez `makeStyles(theme)` w `useMemo`). Ikona: SVG w `assets/logo/`, PNG generowane skryptem Playwright.

**Tech Stack:** Expo SDK 58, `@expo/vector-icons` (Ionicons), `expo-system-ui`, `expo-sqlite/kv-store`, React Navigation themes (Expo Router).

**Spec:** `docs/superpowers/specs/2026-12-13-etap-7-wyglad-design.md`

## Global Constraints

- Bez bibliotek stylów/UI; zależności tylko `@expo/vector-icons`, `expo-system-ui` (przez `expo install`).
- UI po polsku. Okładki zawsze w oryginalnych kolorach. Kontrast tekstu ≥ 4.5:1 we wszystkich motywach.
- Domyślny wybór: `auto`. Klucz w kv-store: `shelfi.theme`, wartości `auto|light|dark|pink`; nieznana wartość → `auto`.
- `app.json`: `userInterfaceStyle: "automatic"` (inaczej system zawsze zgłasza jasny).

## Review Focus

- Nieznana/uszkodzona wartość w kv-store → `auto`, bez wyjątku.
- `auto` przy `useColorScheme()` = `null`/`unspecified` → jasny.
- Zmiana motywu systemu przy otwartej aplikacji w trybie `auto` → przełącza się na żywo.
- Pasek stanu czytelny w każdym motywie (ciemne ikony na jasnym/różowym, jasne na ciemnym).
- Nagłówki Stack i tło ekranów (brak białego błysku w ciemnym motywie) – motyw nawigacji z palety.

---

### Task 1: Rdzeń motywów
**Files:** `src/theme/themes.ts`, `src/theme/resolveTheme.ts`, `src/theme/themeStorage.ts`, `src/theme/ThemeProvider.tsx`, testy w `src/theme/__tests__/`.
**Produces:** `type ThemeChoice = 'auto'|'light'|'dark'|'pink'`; `interface Theme { name; dark: boolean; colors: {background, surface, surfaceAlt, text, textMuted, border, primary, onPrimary, accent, danger, warningBg, warningText}; radius: {s,m,l}; space: (n)=>number }`;
`resolveTheme(choice, system: 'light'|'dark'|null|undefined): Theme`; `loadThemeChoice(storage): ThemeChoice`, `saveThemeChoice(storage, c)`;
`ThemeProvider`, `useTheme(): Theme`, `useThemeChoice(): [ThemeChoice, (c) => void]`.
- [ ] Testy RED: auto+dark→dark, auto+null→light, pink→pink niezależnie od systemu; load z `'foo'`/null → `auto`; save→load; kontrast `text` na `background` i `surface` ≥ 4.5 w każdej palecie (funkcja kontrastu w teście).
- [ ] GREEN, commit.

### Task 2: Podłączenie w layoucie
**Files:** `src/app/_layout.tsx`, `app.json`.
- [ ] `ThemeProvider` nad `DbProvider`; `Stack` `screenOptions` (headerStyle, headerTintColor, contentStyle z palety); motyw nawigacji (ThemeProvider z `@react-navigation/native` przez expo-router) z palety; `StatusBar style` z `theme.dark`; `SystemUI.setBackgroundColorAsync(background)`.
- [ ] `userInterfaceStyle: automatic`, plugin `expo-system-ui` jeśli wymagany. Commit.

### Task 3: Ustawienia i nawigacja ikonami
**Files:** `src/app/settings.tsx`, `src/app/index.tsx`, `src/app/_layout.tsx`, test `src/__tests__/SettingsScreen.test.tsx`.
- [ ] Test RED: ekran pokazuje 4 opcje motywu z zaznaczeniem bieżącej; dotknięcie „Ciemny” zapisuje `dark`; jest link „Kopia zapasowa” i tekst „Wersja {APP_VERSION}”.
- [ ] GREEN. Nagłówek półki: ikony `scan-outline`, `add`, `settings-outline` z `accessibilityLabel` „Skanuj”, „Dodaj”, „Ustawienia”. Stopkę wersji przenieść z kopii do Ustawień. Commit.

### Task 4: Migracja ekranów na tokeny
**Files:** wszystkie `src/app/**` i `src/**/components/*.tsx` z kolorami na sztywno.
- [ ] Każdy plik: `const theme = useTheme(); const styles = useMemo(() => makeStyles(theme), [theme])`; zero literałów kolorów poza okładkami/placeholderami (sprawdzenie: `grep -rE "#[0-9a-fA-F]{3,6}" src --include=*.tsx` → tylko `src/theme/`).
- [ ] Dopracowanie: karty z zaokrągleniem i obramowaniem, okładki z zaokrągleniem, chipy, przyciski główne/drugorzędne, pola tekstowe, puste stany z ikoną.
- [ ] Istniejące testy zielone (w testach `ThemeProvider` nie jest wymagany: `useTheme()` bez providera zwraca motyw jasny). Commit.

### Task 5: Logo, ikona, splash
**Files:** `assets/logo/shelfi-logo.svg`, `scripts/render-icons.js`, `assets/icon.png`, `assets/android-icon-*.png`, `assets/splash-icon.png`, `assets/favicon.png`, `app.json`.
- [ ] SVG „Półka” (z propozycji 1, dopracowane proporcje). Skrypt renderuje: icon 1024 (logo na `#F7F8FA`), adaptive foreground 1024 (logo w 66% strefie bezpiecznej, przezroczyste tło), background (jednolity `#F7F8FA`), monochrome (biały kształt), splash 1024 (przezroczysty), favicon 48.
- [ ] `app.json`: `adaptiveIcon.backgroundColor` `#F7F8FA`, splash (plugin `expo-splash-screen` jeśli jest w projekcie, tło jasne i ciemne). Sprawdzenie: `expo prebuild` w kopii → zasoby wygenerowane. Commit.

### Task 6: Zrzuty i dopracowanie
- [ ] `npm run web:preview` + Playwright: półka (siatka i artyści, z przykładowymi płytami), szczegóły płyty, Ustawienia – w 4 motywach; zestawienie PNG do `/mnt/project-files/etap7/`.
- [ ] Poprawki wizualne po przeglądzie zrzutów. Commit.

## Final
`npm run typecheck && npm run lint && npm test`, bundle Android, recenzja gałęzi (opus), PR.
