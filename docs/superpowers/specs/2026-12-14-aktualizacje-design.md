# Aktualizacje aplikacji – projekt (krótki)

Data: 2026-12-14. Zaakceptowany przez Sebę w wątku „Ułatw aktualizację aplikacji u użytkownika”.

## Po co

Ty i osoby, którym dasz Shelfi, nie musicie pilnować nowych wersji ani szukać pliku APK. Aplikacja sama mówi,
że jest nowa wersja, i jednym stuknięciem prowadzi do pobrania.

## Cele / nie-cele

- Cel: informacja o nowej wersji w aplikacji + szybkie pobranie APK z GitHub Releases.
- Nie-cel: instalacja z wnętrza aplikacji (uprawnienie `REQUEST_INSTALL_PACKAGES`, moduł natywny), OTA/EAS Update
  (wymaga konta Expo), własny serwer, powiadomienia systemowe.
- Anty-cel: aplikacja, która bez internetu albo przy limicie GitHub API pokazuje błędy lub spowalnia start.

## Ograniczenia

- Repo było prywatne: anonimowe API i linki do APK nie działają. **Decyzja Seby: repo staje się publiczne**
  (zmienia to sam w ustawieniach GitHub). Historia gitu sprawdzona – bez sekretów.
- Bez tokenów w aplikacji. Anonimowe GitHub API: 60 zapytań/h na IP – sprawdzanie maks. raz na dobę.
- APK podpisany stałym kluczem, więc instalacja na istniejącą aplikację zachowuje dane.

## Podejścia

1. **Sprawdzanie GitHub API + pobranie w przeglądarce (wybrane).** Bez nowych zależności i uprawnień, działa w Expo Go.
2. Pobranie i uruchomienie instalatora z aplikacji: o jedno stuknięcie mniej, ale uprawnienie „nieznane aplikacje”,
   moduł natywny i brak możliwości testu w Expo Go. Odłożone.
3. Zewnętrzna aplikacja (Obtainium): zero kodu, ale użytkownik musi ją zainstalować i skonfigurować.

Gdzie sprawdzać: publiczne repo Shelfi (wybór Seby) zamiast osobnego publicznego repo na APK albo braku sprawdzania.

## Projekt

- `GET https://api.github.com/repos/Pietro555/Shelfi/releases/latest` (najnowsze nie-szkic, nie-prerelease).
  Wersja z `tag_name` (`vX.Y.Z`), link: zasób `*.apk` (`browser_download_url`), a bez niego strona wydania (`html_url`).
- Porównanie z `APP_VERSION` po X.Y.Z liczbowo. Nieprawidłowy tag = brak aktualizacji.
- Automatycznie przy starcie aplikacji, najwyżej raz na 24 h. Wynik (czas + znalezione wydanie) w `expo-sqlite/kv-store`
  (`shelfi.updateCheck`), żeby kropka była widoczna też po restarcie bez internetu. Po zainstalowaniu nowej wersji
  zapamiętane wydanie nie jest już nowsze, więc znika samo.
- Błąd sieci / HTTP / limit: cicho, bez zmiany zapamiętanego wyniku i bez zapisu czasu (następny start spróbuje znów).
- Półka: kropka (kolor akcentu) na ikonie Ustawień, gdy jest nowsza wersja.
- Ustawienia → O aplikacji: pod wersją
  - jest nowsza: „Dostępna wersja X.Y.Z” + przycisk **Pobierz** (otwiera link w przeglądarce),
  - przycisk **Sprawdź aktualizacje** (zawsze pyta GitHub) i wynik: „Masz najnowszą wersję” / „Nie udało się sprawdzić…”.
- Kod w `src/update/` (wersje, klient GitHub, logika sprawdzania, magazyn stanu w pamięci + hook), w ekranach tylko
  wywołania. Instrukcja w `docs/wydanie.md` uzupełniona.

## Zostawione budowniczemu

Wygląd karty w O aplikacji (spójny z istniejącymi kartami), nazwy plików w `src/update/`.
