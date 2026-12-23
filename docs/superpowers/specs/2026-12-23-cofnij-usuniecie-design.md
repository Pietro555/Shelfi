# „Cofnij” po usunięciu płyt – projekt

Data: 2026-12-23. Punkt 1 etapu 3 z planu usprawnień po v1.4.1 (wybrany przez Sebę).

## Działanie

- Po usunięciu jednej płyty (ekran płyty) albo zaznaczonych płyt (półka) na dole ekranu przez 8 s stoi pasek
  „Usunięto: … · Cofnij”. Jest wspólny dla wszystkich ekranów, bo po usunięciu wraca się na półkę, ekran artysty lub losowanie.
- „Cofnij” przywraca płyty bez zmian: te same id, daty, notatki, utwory, miejsce na półce, artyści i obrazy.
- Pytanie przed usunięciem zostaje. Cofnąć można tylko ostatnie usunięcie; kolejne kończy poprzednie.

## Podejścia

1. **Zapamiętanie wierszy i przywrócenie (wybrane).** Baza jest od razu w stanie po usunięciu, więc statystyki,
   szukanie i kopia nie wymagają zmian. Bez migracji.
2. Znacznik „usunięta” w bazie: wymaga migracji i pomijania takich płyt w każdym zapytaniu.
3. Odłożenie całego usunięcia o 8 s: płyta nadal byłaby w kopii i statystykach, a zamknięcie aplikacji anulowałoby usunięcie.

## Obrazy

Pliki kasowane są po 8 s i tylko wtedy, gdy nie używa ich żadna płyta ani artysta. Gdy aplikacja zostanie wcześniej
zamknięta, usunie je sprzątanie nieużywanych obrazów. Sprzątanie i ekran Pamięć pomijają pliki czekające na „Cofnij”.

## Przypadki brzegowe

- Ta sama płyta dodana ponownie przed cofnięciem: nie powstaje drugi raz.
- Artysta dodany ponownie z inną płytą: użyty istniejący, bez duplikatu.
- Po zamknięciu aplikacji cofnąć już nie można.
