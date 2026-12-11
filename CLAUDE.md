# Shelfi

Wirtualna półka na płyty CD (później winyle) na Androida. Dane tylko lokalnie w telefonie, bez serwera.
Pełny opis: [docs/superpowers/specs/2026-12-12-shelfi-design.md](docs/superpowers/specs/2026-12-12-shelfi-design.md).

@AGENTS.md

## Stack

Expo SDK 58 + React Native + TypeScript (strict), Expo Router, Jest (`jest-expo`) + React Native Testing Library 14
(`render` jest asynchroniczny: `await render(...)`). Planowane: `expo-sqlite` + Drizzle ORM, `expo-camera`.

## Polecenia

- `npm start` – serwer deweloperski (Expo Go: skan QR)
- `npm test` – testy Jest
- `npm run typecheck` – `tsc --noEmit`
- `npm run lint` – ESLint (`expo lint`)

Przed zgłoszeniem zadania jako gotowe: `npm run typecheck && npm run lint && npm test`.

## Struktura

- `src/app/` – tylko ekrany (Expo Router); każdy plik to trasa, więc testów tu nie trzymamy
- `src/<funkcja>/` – logika według funkcji (np. `src/barcode/`, `src/db/`, `src/musicbrainz/`)
- testy w `__tests__/` obok kodu; testy ekranów w `src/__tests__/`
- import z `src/` przez alias `@/` (np. `@/barcode/normalize`)
- specyfikacje: `docs/superpowers/specs/`, plany: `docs/superpowers/plans/`

## Zasady

- UI po polsku.
- TDD dla logiki: najpierw test, który nie przechodzi.
- Zależności tylko przez `npx expo install <pakiet>` (w chmurze: `EXPO_OFFLINE=1 npx expo install ...`, bo api.expo.dev jest zablokowane).
- Żadnych sekretów ani tokenów API w repo; tylko darmowe API bez kluczy.
- MusicBrainz: maks. 1 zapytanie/s, nagłówek `User-Agent: Shelfi/<wersja> ( https://github.com/Pietro555/Shelfi )`.
- Każdy etap to osobny PR; CI (typecheck, lint, test) musi być zielone.

## Dokumentacja

Expo zmienia API co wydanie. Przed użyciem API Expo, expo-sqlite czy Drizzle sprawdź aktualną dokumentację
przez serwer MCP Context7 (`.mcp.json`) albo wersjonowaną dokumentację Expo (patrz AGENTS.md).
