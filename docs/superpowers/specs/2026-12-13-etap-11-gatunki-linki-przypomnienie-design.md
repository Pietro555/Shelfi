# Etap 11: gatunki, linki do odsłuchu, przypomnienie o kopii

Data: 2026-12-13. Punkty 5, 2 i 8 z listy Seby. Propozycje z wątku zaakceptowane przez Sebę 2026-12-13 15:32.
Równolegle trwa etap 10 (półka, Ustawienia: widok kompaktowy, losowanie, statystyki). Filtr półki i statystyki
po gatunkach = później, po scaleniu etapu 10.

## 1. Gatunki

- Źródło: MusicBrainz, gatunki grupy wydań (`release-group/<id>?inc=genres`); gdy grupa ich nie ma – gatunki
  wydania (`inc=genres` w obecnym zapytaniu o wydanie). Sortowanie wg głosów malejąco, maks. **3**.
  (Decyzja przy wykonaniu: zamiast sumowania – grupa wydań ma pierwszeństwo, bo to tam głosuje społeczność.)
  Nazwy w oryginale (angielskie, małe litery, jak w MusicBrainz).
- Zapis: kolumna `albums.genres` (JSON – tablica nazw). `null` = nie sprawdzano; `[]` = sprawdzono, brak.
- Pokazywane w szczegółach płyty jako „chipsy” pod rokiem/wytwórnią. Brak gatunków = nic.
- Edycja: pole „Gatunki” w formularzu (oddzielone przecinkami; puste = brak), też dla płyt dodanych ręcznie.
- Podgląd nowej płyty: gatunki wydania od razu, gatunki grupy wydań jako kolejny dodatek doładowania (etap 9).
- Uzupełnienie dla posiadanych płyt: przycisk w „Kopia zapasowa” (karta jak „Pobierz brakujące zdjęcia”):
  „Uzupełnij gatunki i linki” – dla płyt z MusicBrainz z `genres = null`; postęp i raport jak przy zdjęciach.
  2 zapytania do MusicBrainz na płytę (wydanie z url-rels + grupa wydań), czyli ok. 2,2 s na płytę.

## 2. Linki do odsłuchu

- Dwa przyciski w szczegółach płyty: „Spotify” i „YouTube”.
- Link bezpośredni z relacji URL wydania w MusicBrainz (`inc=url-rels`; adresy `open.spotify.com/album/…`,
  `youtube.com`/`music.youtube.com`), zapisany w `albums.spotify_url` / `albums.youtube_url`.
- Brak linku bezpośredniego → wyszukiwanie „artysta tytuł”: `https://open.spotify.com/search/<q>`,
  `https://music.youtube.com/search?q=<q>`. Android otwiera aplikację, jeśli jest zainstalowana.
- Bez kluczy API. Linki uzupełnia ten sam przycisk co gatunki.

## 3. Przypomnienie o kopii

- Ustawienia: włącznik „Przypominaj o kopii zapasowej” + wybór „co tydzień” / „co miesiąc” (domyślnie wyłączone,
  po włączeniu tydzień). Włączenie prosi o zgodę na powiadomienia (Android 13+); odmowa = włącznik wraca.
- Powiadomienie lokalne (`expo-notifications`, działa w Expo Go; zdalne push nie są potrzebne), tylko gdy od
  ostatniej kopii kolekcja się zmieniła. Zmiana = inna liczba płyt albo nowszy znacznik zmiany
  (nowa kolumna `albums.updated_at`, ustawiana przy edycji; dodanie ma `added_at`).
- Planowanie przy starcie aplikacji i przy przejściu w tło: jeśli włączone i są zmiany → jedno powiadomienie
  o 18:00 w dniu (ostatnia kopia albo pierwsza płyta) + okres; gdy termin minął – najbliższe 18:00 co najmniej
  za godzinę (przeliczenia tego samego dnia go nie przesuwają). Inaczej brak zaplanowanego.
- Kopia przez „Udostępnij” też liczy się jako zrobiona (Android nie mówi, czy arkusz anulowano) – decyzja Claude.
  Kopia (zapis na telefonie / udostępnienie) zapamiętuje stan kolekcji i czas.
- Stuknięcie w powiadomienie otwiera ekran kopii zapasowej.

## Kopia zapasowa

Wersja 3: dochodzą `genres`, `spotifyUrl`, `youtubeUrl`. Import przyjmuje 1–3.

## Decyzje Claude

- Jedna migracja (0003) na 4 kolumny. Ustawienia przypomnienia w kv-store jak motyw.
- Uzupełnianie ręcznym przyciskiem, nie w tle przy starcie (jawne użycie sieci, limit 1/s).

## Nie-cele

Filtr/statystyki po gatunkach (po etapie 10), tłumaczenie gatunków, inne serwisy (Tidal, Apple Music).
