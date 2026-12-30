# Wykonawcy utworów na składankach – projekt

Data: 2026-12-30. Punkt F2 z listy po v1.5.1 (wybrany przez Sebę).

## Cel

Składankę da się znaleźć po artyście utworu, a na ekranie płyty widać, kto wykonuje dany utwór.
MusicBrainz podaje wykonawcę każdego utworu, ale aplikacja dotąd go pomijała.

## Działanie

- Wykonawca jest zapisywany tylko wtedy, gdy różni się od artysty płyty (składanki, splity, duety na zwykłej płycie).
- Ekran płyty i podgląd przed dodaniem: wykonawca pod tytułem utworu.
- Szukanie na półce: słowa mogą być w wykonawcy i tytule jednego utworu („kult arahja”). Pod płytą widać „♪ Kult – Arahja”.
- Edycja i dodawanie ręczne: linia `Artysta | Tytuł 3:45`. Myślnik odpada, bo bywa częścią tytułu.
- „Uzupełnij wszystko” dociąga wykonawców płytom z MusicBrainz, które są już na półce.
- Kopia zapasowa w wersji 7 ma wykonawców; starsze kopie nadal się importują.

## Podejścia

1. **Tekst przy utworze (wybrane).** Kolumna `tracks.artist_credit`; jedna prosta migracja, szukanie bez dodatkowych złączeń.
2. Powiązanie utworów z tabelą artystów: składanka dodałaby dziesiątki artystów bez własnych płyt do widoku „Artyści”,
   łączenia i pobierania zdjęć. Koszt nie pasuje do celu, którym jest szukanie.

## Zasady danych

- `artist_credit`: `null` = nie sprawdzano, `''` = taki sam jak artysta płyty, tekst = inny wykonawca.
- Uzupełnianie dotyczy płyt z MusicBrainz, które mają utwór z `null`. Wpisanych ręcznie wykonawców nie zmienia.
  Utwór dopasowuje po tytule, a przy poprawionym tytule po płycie i pozycji.
- Uzupełniony wykonawca ustawia `updated_at` płyty, więc trafi do automatycznej kopii. Samo sprawdzenie bez nowych danych – nie.

## Poza zakresem

Składanki na ekranie artysty, statystyki i odsłuch Deezera według wykonawcy utworu.
