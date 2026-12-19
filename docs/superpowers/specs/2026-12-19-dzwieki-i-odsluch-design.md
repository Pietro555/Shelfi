# Dźwięki interfejsu i odsłuch 30 s (D1 + D2)

Data: 2026-12-19. Wybór Seby z listy propozycji po v1.3.3.

## D1. Dźwięki interfejsu
- `expo-audio` (~58.0.12, jest w Expo Go). Tryb `mixWithOthers`: dźwięki nie zatrzymują muzyki z innej aplikacji.
- Ustawienia → „Dźwięki”: Wyłączone / Tylko skaner (domyślnie) / Wszystkie. Klucz kv `shelfi.sounds`.
- Dźwięki: `scan` i `scanDuplicate` (skaner, razem z wibracją), `added` (płyta dodana z podglądu lub ręcznie),
  `sleeveCd` / `sleeveVinyl` (wysuwanie płyty z papierowej koperty na ekranie płyty; „Inne” bez dźwięku),
  `tick` i `ding` (losowanie). Poprawka po teście: szelest koperty zamiast kliku pudełka i igły.
- Próbki syntetyzowane przez `scripts/generate-sounds.js` (WAV 16 bit mono 22 kHz, razem ok. 110 KB) – bez licencji.
- Błąd odtwarzania nigdy nie przerywa akcji (`createSoundPlayer` łapie wyjątki).

## D2. Odsłuch 30 s
- Deezer API bez klucza: `album/upc:<kod>` (warianty 12/13 cyfr), potem `search/album` po artyście i tytule
  (wynik tylko przy zgodnym artyście i tytule), pełna lista utworów z `album/<id>/tracks`, gdy odpowiedź jest niepełna.
- Dopasowanie utworów: tytuł bez dopisków w nawiasach i po myślniku; przy równej liczbie utworów reszta po pozycji.
- Linki fragmentów wygasają: tylko pamięć podręczna w sesji (20 min), nic w bazie ani w kopii.
- Ekran płyty i podgląd przed dodaniem: przycisk ▶/⏸ przy utworach z fragmentem, pasek odtwarzacza na dole
  (tytuł, suwak postępu z przewijaniem – stuknięcie lub przeciągnięcie, czytnik ekranu ±5 s – pauza, zamknięcie), podpis „Fragmenty 30 s z serwisu Deezer”. Po końcu fragmentu gra następny.
- Odsłuch w trybie `doNotMix` (inna muzyka pauzuje); stop po wyjściu z ekranu, pauza w tle; jeden wspólny odtwarzacz.
- Offline albo brak albumu w Deezerze: brak przycisków, bez komunikatu.
- Deezer jest zablokowany w środowisku chmurowym – dopasowanie sprawdzane na telefonie (Expo Go).
