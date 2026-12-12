# Etap 6: wydanie APK – projekt (krótki)

## Po co

Prawdziwa kolekcja ma żyć w zainstalowanej aplikacji, nie w Expo Go. Seba potrzebuje samodzielnego pliku APK,
który zainstaluje na swoim telefonie (i każdym innym Androidzie), oraz prostej drogi do kolejnych wersji
bez utraty danych.

## Cele

- APK budowany automatycznie w GitHub Actions i publikowany w GitHub Releases (bez konta Expo, bez instalacji po stronie Seby).
- Każda wersja podpisana tym samym, stałym kluczem: aktualizacja instaluje się na poprzednią i zachowuje dane.
- Numer wersji widoczny w aplikacji; ten sam numer w nagłówku User-Agent do MusicBrainz.
- Instrukcja: jednorazowe utworzenie klucza, wydanie nowej wersji, instalacja i aktualizacja na telefonie.

## Poza zakresem

- Google Play (AAB, konto deweloperskie), aktualizacje OTA, automatyczne sprawdzanie nowych wersji w aplikacji.
- Wygląd, logo i własna ikona – osobny etap 7 po wydaniu (ustalone 2026-12-12); etap 6 wydaje APK z obecną ikoną.

## Anty-cele

- Klucz podpisu ani hasła nigdy w repo ani w logach CI.
- Wydanie, które nie instaluje się jako aktualizacja poprzedniego (zmiana klucza lub `package`).

## Podejścia (wybrane: A)

| | Podejście | Kompromis |
|---|---|---|
| **A** | **GitHub Actions: `expo prebuild` + Gradle `assembleRelease`, APK w Releases** | Bez konta i bez instalacji; klucz raz do sekretów repo. Wybrane przez Sebę 2026-12-12. |
| B | EAS Build | Wymaga konta Expo i logowania u Seby; kolejka i limit darmowego planu. |
| C | Lokalny Gradle na Windows | JDK + Android SDK po stronie Seby. |

## Decyzje Claude (do korekty)

- **Wyzwalacz:** wypchnięcie tagu `vX.Y.Z` buduje podpisany APK i tworzy Release `Shelfi X.Y.Z` z plikiem
  `shelfi-X.Y.Z.apk`. Workflow sprawdza, że tag zgadza się z wersją w `package.json`.
- **Sprawdzenie bez klucza:** ten sam workflow na PR zmieniającym budowanie (i ręcznie, `workflow_dispatch`)
  buduje APK podpisany kluczem debug jako artefakt CI – dowód, że budowanie działa, zanim powstanie klucz.
- **Wersja:** jedno źródło prawdy to `version` w `package.json`. `app.json` → `app.config.ts`, które czyta wersję
  i wylicza `android.versionCode = major*10000 + minor*100 + patch` (rośnie z każdą wersją).
- **Podpis:** własny plugin konfiguracji (`plugins/withReleaseSigning.js`) dopisuje do wygenerowanego
  `android/app/build.gradle` konfigurację `release` czytającą plik klucza i hasła ze zmiennych środowiskowych.
  Bez zmiennych wydanie podpisuje się kluczem debug (tak jak dziś). Katalogu `android/` nie commitujemy.
- **Klucz:** Seba tworzy go raz u siebie (keystore PKCS12 przez `keytool` z JDK albo `openssl` z Git Bash),
  wkleja do sekretów repo: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`
  (hasło klucza = hasło keystore w PKCS12). Kopię pliku trzyma bezpiecznie poza repo – bez niej nie da się wydać aktualizacji.
- **Wersja w aplikacji:** na ekranie „Kopia” stopka „Shelfi X.Y.Z” z `expo-constants`; `USER_AGENT` składany z tej samej wersji.
- **Dokumentacja:** sekcja „Budowa APK” w CLAUDE.md i `docs/wydanie.md` z krokami dla Seby.

## Zostawione wykonawcy

- Wersje akcji GitHub, JDK (zgodny z Gradle z SDK 58), cache Gradle.
- Dokładna treść modyfikacji `build.gradle` (byle odporna na ponowny `prebuild`).
