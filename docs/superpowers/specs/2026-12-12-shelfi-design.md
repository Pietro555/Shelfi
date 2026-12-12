# Shelfi – dokument projektowy

Data: 2026-12-12 · Status: do akceptacji

## Cel i powód

Shelfi to osobista, wirtualna półka na płyty CD na telefon z Androidem. Właściciel chce mieć
kolekcję zawsze przy sobie (np. w sklepie płytowym sprawdzić, czy już ma dany album), także bez
internetu. Dodawanie płyt ma być szybkie: skan kodu kreskowego, a gdy się nie uda, ręczne wyszukanie.
Projekt jest też eksperymentem: budowa aplikacji metodą vibecodingu w Claude Code.

## Cele

- Skan kodu kreskowego CD (EAN-13 / UPC-A) → rozpoznanie albumu w darmowej bazie (MusicBrainz).
- Ręczne wyszukiwanie po tytule i/lub artyście, gdy skan zawiedzie albo kodu brak.
- Ekran szczegółów przed dodaniem: okładka, tytuł, artysta, rok, wytwórnia, lista utworów
  (z czasami), opis artysty.
- Dodanie do półki zapisuje lokalnie komplet danych albumu i artysty oraz okładkę.
- Offline: przeglądanie półki, wyszukiwanie/filtrowanie w kolekcji, szczegóły albumu i artysty.
- Eksport i import kopii zapasowej kolekcji do pliku.
- Ręczne dodanie płyty, której nie ma w MusicBrainz (tytuł, artysta, rok, utwory, zdjęcie okładki
  z aparatu lub galerii) oraz edycja danych albumu na półce.
- Usuwanie albumu z półki.
- Dystrybucja: produkt końcowy to samodzielny plik instalacyjny Androida (APK), który właściciel może
  przenieść i zainstalować na innym telefonie bez Expo Go (wymaganie właściciela, 2026-12-12).

## Poza zakresem (na teraz)

- Winyle (będą później; model danych ma je przewidywać polem `format`).
- iOS (stack go nie wyklucza, ale nie testujemy i nie budujemy).
- Konta, synchronizacja w chmurze, jakikolwiek własny serwer.
- Ceny, wartość kolekcji, lista życzeń, oceny.
- Masowe skanowanie seriami. Start to ok. 20–50 płyt i kolekcja rośnie stopniowo, więc dodawanie
  po jednej wystarcza (decyzja właściciela).

## Anty-cele (porażka, nawet jeśli „działa”)

- Utrata kolekcji przy aktualizacji aplikacji (migracje schematu muszą zachowywać dane).
- Półka niedostępna lub pusta bez internetu (brak okładek, brak opisów).
- Potrzeba stawiania serwera bazy danych lub trzymania sekretów (tokenów API) w aplikacji.
- Ciche dodanie złego wydania, gdy kod kreskowy pasuje do kilku.

## Ograniczenia

- Platforma docelowa: Android. Telefon właściciela służy do testów w Expo Go.
- Dane wyłącznie lokalnie w telefonie. Lokalny SQLite jest dozwolony; serwer SQL nie.
- Tylko darmowe API bez kluczy (Discogs odpada, bo wymaga tokena).
- MusicBrainz: maks. 1 zapytanie/s, wymagany własny nagłówek `User-Agent`
  (np. `Shelfi/0.1 ( https://github.com/Pietro555/Shelfi )`).
- Repo: GitHub `Pietro555/Shelfi`, praca na gałęziach i przez PR.

## Rozważone podejścia

| Podejście | Za | Przeciw |
|---|---|---|
| **A. Expo (React Native + TS) + expo-sqlite + Drizzle ORM** | Szybka pętla w Expo Go, APK przez EAS Build bez Android Studio, typowany schemat i migracje, możliwy podgląd w przeglądarce w sesjach chmurowych | Warstwa JS (bez znaczenia przy tej skali) |
| B. Flutter + drift + mobile_scanner | Płynne UI | Dart, wolniejsza pętla zmiana → telefon |
| C. Kotlin + Compose + Room + ML Kit | Najlepsza integracja z Androidem | Tylko Android, każdy test to budowa Gradle |

Odrzucone: PWA (zawodne skanowanie i trwałość danych w przeglądarce), pliki JSON zamiast SQLite
(wyszukiwanie/filtrowanie i migracje są wygodniejsze w SQLite, a właściciel dopuścił lokalne SQL).

**Wybrane: A** (decyzja właściciela, 2026-12-12).

## Decyzje o sposobie wykonania

- **Stack:** Expo (aktualne SDK), TypeScript strict, Expo Router, `expo-camera` (skaner), `expo-sqlite`
  + Drizzle ORM z migracjami, `expo-file-system` (okładki, eksport), `expo-sharing` /
  `expo-document-picker` (kopia zapasowa).
- **Źródła danych:**
  - MusicBrainz `/ws/2/release?query=barcode:<kod>` oraz wyszukiwanie po tytule/artyście;
    szczegóły `/ws/2/release/<mbid>?inc=recordings+artist-credits+labels+release-groups+url-rels`.
  - Cover Art Archive: `https://coverartarchive.org/release/<mbid>/front-500` (fallback: release-group).
  - Opis artysty: relacje URL artysty w MusicBrainz → Wikidata → artykuł Wikipedii,
    najpierw polski, potem angielski; streszczenie z REST API Wikipedii (`/page/summary`).
- **Model danych (SQLite):**
  - Własne klucze (UUID) we wszystkich tabelach; `mbid` jest opcjonalne i unikalne, gdy jest,
    bo albumy i artyści mogą być dodani ręcznie (decyzja właściciela).
  - `artists` (id PK, mbid NULL UNIQUE, name, sort_name, type, country, life_span, bio, bio_lang, bio_source_url, updated_at)
  - `albums` (id PK, mbid NULL UNIQUE, release_group_mbid NULL, source [`MUSICBRAINZ` | `MANUAL`], title, year, label, barcode, format [`CD` | `VINYL`],
    cover_path, added_at, notes)
  - `album_artists` (album_id, artist_id, position, join_phrase) – obsługa kilku artystów
  - `tracks` (album_id, disc_no, position, title, length_ms)
  - Artysta zapisany raz i współdzielony przez albumy.
- **Okładki:** pobierane przy dodaniu, zapisywane jako pliki w katalogu aplikacji; w bazie tylko ścieżka.
- **Kod kreskowy:** normalizacja przed wyszukaniem (UPC-A ↔ EAN-13 z wiodącym zerem – szukamy obu wariantów).
- **Wiele wyników:** gdy kod pasuje do kilku wydań, użytkownik wybiera z listy (kraj, rok, wytwórnia, okładka).
- **Duplikaty:** przy dodaniu ostrzeżenie, jeśli to samo `mbid` (lub kod kreskowy) już jest na półce.
- **Ręczne dodanie:** wejście z ekranu „nie znaleziono” i z menu; okładka przez `expo-image-picker`.
  Ręcznego artystę można później powiązać z MusicBrainz (opcjonalnie, wybór wykonawcy).
- **Kopia zapasowa:** eksport do jednego pliku (JSON z danymi + okładki w ZIP lub sam JSON z ponownym
  pobraniem okładek – wybór wykonawcy), import z zastępowaniem lub scalaniem (klucz: `mbid`, gdy jest, w przeciwnym razie własne `id`).
- **Formaty w wynikach (decyzja Claude):** pokazujemy wszystkie wydania z etykietą formatu
  (CD, winyl, kaseta, cyfrowe), CD na górze listy; `format` zapisywany z nośnika w MusicBrainz.
- **Instalacja (decyzja Claude):** Expo Go tylko do bieżącego rozwoju. Prawdziwą kolekcję trzymamy
  w samodzielnym APK z EAS Build (profil `preview`), budowanym od etapu 2. Dane w Expo Go i w APK są
  rozdzielne, przeniesienie tylko przez eksport/import.
- **Język UI:** polski.
- **Testowanie:**
  - Jest: logika (parsowanie odpowiedzi API na zapisanych fixture'ach, normalizacja kodów,
    warstwa danych, eksport/import).
  - GitHub Actions: `tsc`, ESLint, Jest na każdym PR.
  - Expo Go na telefonie właściciela: testy ręczne, w szczególności kamery.
  - `expo start --web` + Playwright: zrzuty ekranów UI w sesjach chmurowych (kamera i SQLite
    mogą wymagać atrap na web).
- **Proces:** etapy jako osobne PR-y: (1) szkielet + CI + CLAUDE.md, (2) model danych + półka offline,
  (3) wyszukiwanie + szczegóły + dodawanie, w tym ręczne dodanie i edycja, (4) skaner, (5) sortowanie/filtry + kopia zapasowa.

## Zostawione wykonawcy

- Wygląd i układ ekranów (prosty, czytelny; siatka okładek na półce).
- Wybór biblioteki stanu/zapytań (np. TanStack Query) i struktura katalogów.
- Sposób kolejkowania zapytań do MusicBrainz, żeby trzymać limit 1/s.
- Rozmiar i kompresja okładek.
- Format pliku kopii zapasowej.
