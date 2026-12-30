# Ekran błędu i widoczna awaria automatycznej kopii – projekt

Data: 2026-12-30. Punkt P6 z listy po v1.5.1 (wybrany przez Sebę).

## Ekran błędu

- Błąd rysowania ekranu: w miejscu ekranu „Coś poszło nie tak”, treść błędu, „Spróbuj ponownie” i „Pokaż logi”.
  Nagłówek ze strzałką wstecz zostaje, więc można wrócić na półkę. Druga granica obejmuje całą aplikację.
- Błąd poza rysowaniem (stuknięcie, zegar), który dziś zamyka APK: ten sam widok na wierzchu, a „Wróć do aplikacji”
  go zamyka; niezapisany formularz pod spodem zostaje. W Expo Go dodatkowo pojawia się czerwony ekran deweloperski.
- Błąd przed narysowaniem aplikacji nadal ją zamyka (nie ma gdzie go pokazać).
- „Nie udało się otworzyć półki” też ma przycisk logów, a przyczyna trafia do dziennika.
- Logi otwierają się wewnątrz ekranu błędu, bez nawigacji, bo ona też może nie działać.
- Narzędzia deweloperskie: przyciski wywołujące oba rodzaje błędu, do sprawdzenia na telefonie.

## Automatyczna kopia

- Gdy ostatnia próba się nie udała, na półce pod wyszukiwarką stoi pasek z przyczyną; stuknięcie otwiera „Kopia zapasowa”.
- Znika sam po udanej kopii albo po wyłączeniu automatycznej kopii. Nie da się go zamknąć bez naprawy.
- Pełna treść błędu trafia do dziennika (na ekranie jest wersja uproszczona).

## Podejścia

1. **Własna granica w `screenLayout` nawigacji i wokół aplikacji (wybrane).** Bez nowych bibliotek; awaria jednego ekranu nie zabiera reszty.
2. `export ErrorBoundary` z Expo Router: trzeba powtarzać w każdym ekranie, a wersja zbiorcza jest oznaczona jako `unstable`.
3. Powiadomienie systemowe o nieudanej kopii: wymaga zgody na powiadomienia i łatwo je przeoczyć.
