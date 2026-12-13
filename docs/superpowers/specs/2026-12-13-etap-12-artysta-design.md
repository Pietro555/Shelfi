# Etap 12: ekran artysty z dyskografią – projekt

Zaakceptowany przez Sebę 2026-12-13.

## Cel
Po wejściu w artystę Seba widzi wszystkie jego albumy z MusicBrainz i od razu wie, które ma na półce, a których brakuje.
Bez internetu ekran pokazuje tylko posiadane płyty tego artysty.

## Zakres
- Wejście: widok „Artyści” na półce, stuknięcie w nagłówek karty (zdjęcie + nazwa) lub w wiersz artysty z jedną płytą
  przez zdjęcie/nazwę. Stuknięcie w okładkę dalej otwiera płytę.
- Ekran `/artist/[name]` (nazwa = tekst artysty z półki): zdjęcie, nazwa, licznik „Masz X z Y albumów”,
  filtr Wszystkie / Mam / Brakuje, przełącznik „Pokaż też EP-ki, koncertowe i kompilacje”, lista po roku.
- Wiersz: okładka, tytuł, rok, znaczek „Na półce” (stuknięcie otwiera płytę) albo wyszarzone „Brak” (bez akcji).
- Domyślnie tylko albumy studyjne (typ Album bez typów dodatkowych). Przełącznik dokłada EP-ki i albumy z typami
  dodatkowymi (koncertowe, kompilacje, ścieżki dźwiękowe itd.).
- Ładowanie: od razu posiadane płyty + „Pobieram dyskografię…”. Błąd: posiadane płyty, komunikat, „Spróbuj ponownie”.
- Artysta bez identyfikatora MusicBrainz (tylko ręczne płyty): same posiadane płyty i dopisek, że dyskografia jest niedostępna.

## Poza zakresem
- Lista życzeń, dodawanie brakującego albumu z tego ekranu, wejście ze szczegółów płyty (po scaleniu etapu 11).
- Migracja bazy i trwały cache dyskografii.

## Rozwiązanie
- Zapytanie: `GET /ws/2/release-group?artist=<mbid>&type=album|ep&limit=100&offset=N` przez wspólnego klienta
  MusicBrainz (ta sama kolejka 1 zapytanie/s), maks. 5 stron.
- Dopasowanie: płyta z półki należy do grupy wydań, gdy `release_group_mbid` jest równe; płyty bez tego pola
  (ręczne) – po tytule po `foldText`. Kilka wydań jednego albumu = jeden wiersz.
- Posiadane płyty, które nie pasują do żadnej pozycji widocznej dyskografii (np. kompilacja przy wyłączonym
  przełączniku albo ręczna o innym tytule), też są na liście jako „Na półce”. Licznik liczy tylko pozycje dyskografii.
- Identyfikator artysty: pierwszy artysta (pozycja 0) płyt z grupy, który ma `mbid`.
- Okładki brakujących: `https://coverartarchive.org/release-group/<id>/front-250`, bez zapisu na dysk;
  przy błędzie wczytania kafelek zastępczy. Posiadane: lokalna okładka.
- Cache dyskografii w pamięci do zamknięcia aplikacji.
- Bez zmian w schemacie bazy. Nowy kod w `src/artist/`; w `src/musicbrainz/client.ts` tylko jedna metoda
  `browseReleaseGroups` (wspólna kolejka limitu).

## Podejścia
1. **Wybrane:** zapytanie przy wejściu na ekran + cache w pamięci. Proste, bez migracji, zawsze świeże.
2. Trwały cache w bazie (nowa tabela) – działa offline po pierwszym wejściu, ale wymaga migracji, a etap 11
   równolegle migruje bazę; odrzucone na teraz.
3. Wyszukiwanie po nazwie artysty zamiast po identyfikatorze – myli artystów o tej samej nazwie; odrzucone.
