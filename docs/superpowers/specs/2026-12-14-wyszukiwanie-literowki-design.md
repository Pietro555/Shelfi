# Wyszukiwanie odporne na literówki – projekt (krótki)

Data: 2026-12-14. Zaakceptowany przez Sebę („OK”) w wątku projektu.

## Cel

Wyszukiwanie płyt po tytule i artyście ma działać także z literówką („metalica master of pupets”):
przy dodawaniu płyty (MusicBrainz) i na półce (offline). Poprawnie wpisane zapytanie działa jak dziś.

Poza zakresem: podpowiedzi „Czy chodziło o…”, literówki w kodzie kreskowym, fonetyka.

## Podejścia

1. **Zawsze zapytanie rozmyte (`słowo~`) do MusicBrainz** – proste, ale każde wyszukiwanie jest cięższe dla serwera,
   a mieliśmy już przeciążenia (503). Odrzucone.
2. **Najpierw zwykłe zapytanie, rozmyte tylko gdy wyniki są słabe (wybrane)** – poprawne zapytania bez zmian
   i bez dodatkowego obciążenia; literówka kosztuje drugie zapytanie (~1 s, limit 1/s).
3. **Lokalna korekta pisowni ze słownika** – wymaga słownika artystów/tytułów, którego nie mamy. Odrzucone.

## Ustalenia

- Próg literówek na słowo (odległość Damerau-Levenshteina, przestawienie liter = 1 błąd):
  słowa do 3 znaków bez tolerancji, 4–7 znaków 1 błąd, 8 i więcej 2 błędy. Porównanie po `foldText`
  (małe litery, bez polskich znaków).
- **Dodawanie (MusicBrainz):** po zwykłym wyszukiwaniu tekstowym, gdy żaden wynik nie zawiera wszystkich słów
  zapytania (dokładnie lub jako początek ostatniego słowa), aplikacja wysyła drugie zapytanie, w którym słowa
  z tolerancją mają dopisek Lucene `~1`/`~2`. Gdy drugie coś zwróci, pokazujemy jego wyniki z dopiskiem
  „Nie znaleziono dokładnie tych słów – pokazuję wyniki o podobnej pisowni.” Gdy drugie się nie uda (błąd sieci)
  albo nic nie zwróci, zostają wyniki pierwszego.
- **Ranking wyników** (`rankCandidates`): słowo pasujące z tolerancją liczy się do pokrycia trochę mniej niż
  dokładne (0,9), więc wyniki z literówką trafiają wysoko, a dokładne trafienia zostają nad nimi.
- **Półka:** gdy dokładne wyszukiwanie (dzisiejsza reguła) nic nie znajdzie, drugi przebieg dopasowuje słowa
  zapytania do wyrazów tytułu, artysty i utworów z tolerancją. Takie wyniki mają znacznik `similar`, a ekran
  pokazuje nad listą „Brak dokładnych wyników – pokazuję podobne”. Filtry i sortowanie działają jak dziś.

## Dla wykonawcy

Logika w czystych funkcjach z testami (TDD): odległość i próg w `src/search/fuzzy.ts`, zapytanie Lucene w kliencie
MusicBrainz (`searchReleasesPage({ text, fuzzy: true })`), decyzja o drugim zapytaniu w `src/add/searchRanking.ts`.
