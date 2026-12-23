# Wydanie APK Shelfi

APK buduje GitHub Actions (workflow „Android APK”). Wydanie = tag `vX.Y.Z` → podpisany APK w zakładce
**Releases** repozytorium. Konto Expo ani Android Studio nie są potrzebne.

## 1. Klucz podpisu (jednorazowo)

Android instaluje aktualizację tylko wtedy, gdy jest podpisana **tym samym kluczem** co zainstalowana wersja.
Zgubiony klucz = kolejne wersje trzeba instalować od nowa (odinstalowanie kasuje dane, ratuje je kopia: Ustawienia → „Kopia zapasowa”).

Utwórz plik klucza `shelfi-release.p12` (format PKCS12) jednym z dwóch sposobów. Wymyśl mocne hasło i zapisz je
w menedżerze haseł.

**A. Git Bash (Git for Windows ma `openssl`):**

```bash
cd ~/Documents   # dowolny folder POZA repozytorium
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:4096 -sha256 -days 10000 -nodes \
  -subj "/CN=Shelfi" -keyout shelfi-key.pem -out shelfi-cert.pem
openssl pkcs12 -export -inkey shelfi-key.pem -in shelfi-cert.pem -name shelfi -out shelfi-release.p12
# openssl zapyta o hasło (Export Password) – to jest ANDROID_KEYSTORE_PASSWORD
# (gdy Git Bash zawiesza się na pytaniu o hasło, poprzedź polecenie słowem: winpty)
rm shelfi-key.pem shelfi-cert.pem
base64 -w0 shelfi-release.p12 > shelfi-release.b64
```

**B. `keytool` z Android Studio (albo JDK), PowerShell, w dowolnym folderze POZA repozytorium:**

```powershell
cd ~\Documents
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -storetype PKCS12 -keystore shelfi-release.p12 -alias shelfi `
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Shelfi"
[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path shelfi-release.p12))) | Set-Content -NoNewline shelfi-release.b64
```

Dodaj trzy sekrety: GitHub → repozytorium **Shelfi** → **Settings → Secrets and variables → Actions → New repository secret**:

| Nazwa | Wartość |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | cała zawartość pliku `shelfi-release.b64` |
| `ANDROID_KEYSTORE_PASSWORD` | hasło klucza |
| `ANDROID_KEY_ALIAS` | `shelfi` |

Potem: plik `shelfi-release.p12` i hasło zachowaj w bezpiecznym miejscu (np. menedżer haseł + kopia na dysku
zewnętrznym), a `shelfi-release.b64` usuń. Nigdy nie wrzucaj ich do repozytorium.

## 2. Wydanie wersji

1. Podbij `version` w `package.json` (np. `1.0.0` → `1.0.1`; druga i trzecia liczba < 100) w PR i scal go.
   Pierwsze wydanie to `1.0.0` – nic nie podbijasz.
2. GitHub → **Releases → Draft a new release → Choose a tag** → wpisz `v1.0.1` (**Create new tag on publish**,
   gałąź `main`) → tytuł `Shelfi 1.0.1` → **Publish release**.
3. Po ok. 15 minutach workflow „Android APK” dołączy do wydania plik `shelfi-1.0.1.apk`
   (postęp: zakładka **Actions**). Gdy tag nie zgadza się z `package.json` albo brakuje sekretów, workflow
   kończy się błędem z opisem i nie dołącza APK. Wydanie utworzone w kroku 2 zostaje wtedy puste: usuń je
   (strona wydania → **Delete**) razem z tagiem (**Tags** → tag → **Delete**), popraw przyczynę i powtórz krok 2.

Log kroku „Podpis APK” pokazuje odcisk SHA-256 certyfikatu – przy każdym wydaniu powinien być taki sam.

## 3. Instalacja na telefonie

APK zawiera tylko kod dla 64-bitowych procesorów ARM (`arm64-v8a`), czyli każdego współczesnego telefonu;
na bardzo starych telefonach 32-bitowych się nie zainstaluje.

1. Na telefonie otwórz stronę wydania na GitHubie i pobierz `shelfi-X.Y.Z.apk`.
2. Otwórz pobrany plik. Android zapyta o zgodę na instalację z tego źródła (przeglądarka / Moje pliki) – zezwól.
3. Aktualizacja: pobierz nowszy APK i zainstaluj go na istniejącą aplikację – dane zostają.

### Powiadomienie o nowej wersji w aplikacji

Aplikacja przy starcie (najwyżej raz na dobę) sprawdza najnowsze wydanie przez GitHub API
(`releases/latest`, bez szkiców i prerelease). Gdy tag `vX.Y.Z` jest nowszy od zainstalowanej wersji, na kole
zębatym półki pojawia się kropka, a w Ustawieniach → O aplikacji karta „Dostępna wersja X.Y.Z” z przyciskiem
**Pobierz i zainstaluj**: aplikacja pobiera APK (z postępem) i otwiera instalator Androida. Za pierwszym razem
Android poprosi o zgodę „Zezwól na instalację z Shelfi” (uprawnienie `REQUEST_INSTALL_PACKAGES`). Pobrany plik
jest usuwany przy następnym uruchomieniu. Przy błędzie jest przycisk **Pobierz w przeglądarce**, a w Expo Go
zamiast tego zwykłe **Pobierz** (link w przeglądarce). Przycisk **Sprawdź aktualizacje** pyta GitHub od razu.

- Wymaga **publicznego** repo – dla prywatnego GitHub zwraca 404 i aplikacja niczego nie pokaże.
- Do wydania musi być dołączony plik `*.apk` (robi to workflow); bez niego „Pobierz” otwiera stronę wydania.
- Wydanie oznaczone jako pre-release nie jest proponowane (dobre do testów na własnym telefonie).

Dane w Expo Go i w zainstalowanej aplikacji są oddzielne. Żeby przenieść kolekcję: w Expo Go Ustawienia (koło zębate) → „Kopia zapasowa” →
„Zapisz na telefonie”, potem w aplikacji Ustawienia → „Kopia zapasowa” → „Importuj z pliku”.

## Wersja testowa („Shelfi Test”)

PR zmieniający budowanie (workflow, `app.json`, `app.config.js`, `plugins/`, `package*.json`) oraz ręczne
uruchomienie workflow budują **Shelfi Test**: osobną aplikację (`com.pietro555.shelfi.test`), która instaluje się
**obok** zwykłej i ma własną, na początku pustą półkę. Kolekcji w zwykłej aplikacji nie rusza. Kod jest budowany
tak samo jak wydanie (`assembleRelease`, z R8), więc nadaje się do szukania błędów, których nie ma w Expo Go.

1. GitHub → **Actions → Android APK → Run workflow** → wybierz gałąź do sprawdzenia → **Run workflow**
   (przy PR zmieniającym budowanie APK powstaje sam).
2. Po ok. 15 minutach otwórz zakończone uruchomienie i pobierz z sekcji **Artifacts** plik
   `shelfi-test-X.Y.Z-N.apk` (14 dni, wymaga zalogowania na GitHubie). GitHub pakuje go w ZIP: rozpakuj na telefonie
   (Moje pliki) albo na komputerze.
3. Zainstaluj APK. Kolejne wersje testowe instalują się na poprzednią, bo podpisuje je ten sam klucz debug.

- Shelfi Test nie sprawdza i nie proponuje aktualizacji.
- Żeby sprawdzić ją na swoich płytach: w zwykłej aplikacji „Zapisz na telefonie”, w testowej „Importuj z pliku”.
- W Shelfi Test **nie wybieraj tego samego folderu automatycznej kopii** co w zwykłej aplikacji: pliki mają takie
  same nazwy, więc rotacja usuwałaby kopie prawdziwej kolekcji.
- Lokalnie ten wariant włącza zmienna `SHELFI_VARIANT=test` (przy `expo prebuild` i przy Gradle). Bez niej powstaje
  zwykła aplikacja, tak jak przy tagu `vX.Y.Z`.
