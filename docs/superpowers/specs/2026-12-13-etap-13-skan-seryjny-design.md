# Etap 13: skanowanie seryjne

Data: 2026-12-13. Punkt 4 z listy Seby; przebieg zaakceptowany przez Sebę 2026-12-13 16:10.

## Przebieg

1. **Skaner:** przełącznik „Seryjnie” (okrągły przycisk obok Przybliż/Latarka/Wpisz kod). W trybie seryjnym aparat
   zostaje włączony; każdy nowy odczytany kod trafia na listę pod ramką. Ten sam kod drugi raz – ignorowany.
   Po odczycie krótka pauza (1,5 s), żeby nie łapać tej samej płyty seriami.
2. **Lista (pod podglądem):** przy kodzie stan: „Szukam…”, „Tytuł – Artysta”, „Kilka wydań”, „Nie znaleziono”,
   „Już na półce”, „Błąd – stuknij, aby ponowić”. Wyszukiwanie po kolei (klient MB: 1 zapytanie/s);
   skanować można dalej bez czekania. Pozycję można usunąć z listy.
3. **„Gotowe (N)”** → ekran przeglądu `/add/batch`:
   - **Znalezione:** „Dodaj wszystkie (N)” – po kolei: wydanie + dodatki (okładka, płyta, opisy, gatunki, linki)
     + zapis; postęp „Dodaję 2 z 5…”. Błąd jednej płyty nie zatrzymuje reszty (zostaje z błędem do ponowienia).
   - **Kilka wydań:** stuknięcie rozwija listę wydań (jak w wyszukiwaniu); wybór → pozycja „znaleziona”.
   - **Nie znaleziono:** „Dodaj ręcznie” (formularz z kodem; po zapisie powrót do przeglądu) albo „Pomiń”.
   - **Już na półce:** tylko informacja.
   - „Zakończ” czyści listę i wraca na półkę.
4. Lista żyje w pamięci aplikacji do „Zakończ” (wyjście ze skanera jej nie kasuje; brak zapisu na dysk).

## Decyzje Claude

- Stan listy: mały moduł-magazyn w `src/batch/` (subskrypcja + `useSyncExternalStore`), bez nowych bibliotek.
- Dodawanie używa `loadRelease` + `loadExtras` z etapu 9/11; pliki pobrane dla płyty, której nie udało się
  zapisać, są kasowane.
- Tryb pojedynczy skanera bez zmian.

## Nie-cele

Zapisywanie listy między uruchomieniami; skanowanie wielu kodów naraz w jednym kadrze.
