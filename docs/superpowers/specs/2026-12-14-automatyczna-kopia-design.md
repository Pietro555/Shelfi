# Automatyczna kopia z rotacją (pkt 17 i 18) – projekt

Data: 2026-12-14. Zakres: zapis kopii po kawałku (17) i automatyczna kopia do wybranego folderu
z trzymaniem N starszych kopii (18). Format danych kopii bez zmian (nadal `version: 3`).

## 17. Zapis kopii po kawałku

Dziś `exportBackup` buduje cały obiekt z okładkami w base64, potem `JSON.stringify` robi z niego jeden
ogromny string. Przy kilkuset płytach to kilkadziesiąt–kilkaset MB w pamięci naraz.

Nowe `writeBackup(db, readImage, sink)`: zapisuje nagłówek, potem każdą płytę osobno
(`JSON.stringify` jednego albumu → `sink.write`), na końcu zamknięcie. W pamięci jest naraz tylko jedna
płyta z okładkami. `sink` to mały interfejs `{ write(text) }`:
- plik w cache (Udostępnij) i plik w folderze SAF (Zapisz na telefonie, kopia automatyczna) – przez
  `File.open()` + `FileHandle.writeBytes` (dopisywanie),
- w testach – tablica stringów; test sprawdza, że wynik to poprawny JSON identyczny z dotychczasową kopią
  (`parseBackup` go przyjmuje).

Import zostaje bez zmian (czyta cały plik). To osobny, trudniejszy temat; zapis jest częstszy.

## 18. Automatyczna kopia

**Kiedy się robi.** Zmiany w kolekcji powstają tylko w aplikacji, więc kopia też robi się przy jej
używaniu, bez zadań w tle (bez nowych bibliotek, działa w Expo Go):
- przy wyjściu z aplikacji (przejście w tło) oraz kilka sekund po starcie,
- tylko gdy włączona, folder wybrany, kolekcja zmieniła się od ostatniej kopii (ta sama logika co
  przypomnienie: liczba płyt / `updated_at`) i od ostatniej automatycznej kopii minął okres:
  „Codziennie” (domyślnie) albo „Co tydzień”,
- jedna kopia naraz (blokada w pamięci).

**Gdzie.** Folder wybrany raz systemowym wyborem (SAF, uprawnienie trwałe – expo-file-system bierze
`takePersistableUriPermission`). Adres folderu w kv-store. Nazwa pliku:
`shelfi-auto-RRRR-MM-DD-GGMM.json`.

**Rotacja.** Po udanym zapisie: lista plików `shelfi-auto-*.json` w folderze, sortowanie po nazwie
(data w nazwie), usuwanie najstarszych ponad wybraną liczbę. Liczba do wyboru: 1, 3, 5 (domyślnie), 10.
Ręczne kopie (`shelfi-kopia-*`) i inne pliki w folderze nie są ruszane.

**Niedokończony plik.** Przy błędzie zapisu plik jest usuwany. Gdyby system zamknął aplikację w trakcie
zapisu (wyjście w tło), plik może zostać ucięty. Stan „ostatnia kopia” zapisujemy dopiero po udanym zapisie,
więc przy następnym użyciu kopia robi się od nowa, a ucięty plik wypadnie przy rotacji.

**Powiązanie z przypomnieniem.** Udana automatyczna kopia = `recordBackup`, więc przypomnienie
o kopii nie przychodzi, gdy automat działa.

**UI** (ekran Kopia zapasowa, nowa karta „Automatyczna kopia” na górze):
- włącznik; przy pierwszym włączeniu wybór folderu (anulowanie = zostaje wyłączona),
- „Folder: …” + „Zmień folder”,
- „Jak często”: Codziennie / Co tydzień,
- „Trzymaj kopii”: 1 / 3 / 5 / 10,
- status: „Ostatnia: 14.12 16:52, płyty: 42” albo błąd („Brak dostępu do folderu – wybierz go
  ponownie”), przycisk „Zrób kopię teraz” (komunikat przez `ActionMessage`).

**Kod.** `src/autoBackup/`: `settings.ts` (kv), `plan.ts` (czy należy zrobić kopię – czysta funkcja),
`rotation.ts` (które pliki usunąć – czysta funkcja), `runAutoBackup.ts` (zapis + rotacja + stan),
`useAutoBackup.ts` (start/tło, wpięte w `_layout.tsx` obok przypomnienia), `AutoBackupCard.tsx`.
`src/backup/`: `writeBackup` + sinki plikowe. Testy: TDD dla planu, rotacji, zapisu po kawałku,
`runAutoBackup` z atrapą folderu; test ekranu karty.

Na web karta się nie pokazuje (jak cały ekran kopii).
