# Wyszukiwanie odporne na literówki – plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wyszukiwanie po tytule/artyście (MusicBrainz i półka) znajduje płyty mimo literówek.

**Architecture:** Czysta funkcja odległości słów z progiem zależnym od długości (`src/search/fuzzy.ts`). MusicBrainz:
drugie zapytanie z `~N` tylko gdy pierwsze nie pokryło wszystkich słów. Półka: drugi, rozmyty przebieg
`filterShelf`, gdy dokładny nic nie zwrócił; wyniki ze znacznikiem `similar`.

**Tech Stack:** TypeScript, Jest (jest-expo), RNTL 14, Expo Router.

**Spec:** `docs/superpowers/specs/2026-12-14-wyszukiwanie-literowki-design.md`

## Global Constraints

- Próg: długość ≤ 3 → 0 błędów, 4–7 → 1, ≥ 8 → 2; przestawienie sąsiednich liter = 1 błąd.
- Porównania po `foldText` z `@/shelf/filterShelf`.
- MusicBrainz: maks. 1 zapytanie/s (kolejka klienta już to pilnuje); drugie zapytanie tylko przy słabych wynikach.
- Komunikaty (dosłownie): „Nie znaleziono dokładnie tych słów – pokazuję wyniki o podobnej pisowni.”
  oraz „Brak dokładnych wyników – pokazuję podobne”.
- UI po polsku; TDD; `npm run typecheck && npm run lint && npm test` zielone.

## Review Focus

- Zapytanie samymi krótkimi słowami („u2”, „abc”) – bez tolerancji, brak drugiego zapytania z samymi `~0`
  (test w Task 2: `fuzzy: true` nie dopisuje `~` do słów ≤ 3 znaki).
- Znaki specjalne Lucene w słowie z literówką („ac/dc~1”) – escapowanie przed dopiskiem `~` (test w Task 2).
- Błąd sieci przy drugim zapytaniu – zostają wyniki pierwszego, bez komunikatu błędu (obsługa w Task 3, ekran).
- Półka: poprawne zapytanie nie zwraca dodatkowych „podobnych” płyt (test w Task 4).
- Półka: rozmyte dopasowanie nie łapie krótkich słów („ok” ≠ „ak”) (test w Task 4).

---

### Task 1: Odległość słów i próg

**Files:** Create `src/search/fuzzy.ts`, Test `src/search/__tests__/fuzzy.test.ts`

**Interfaces – Produces:**
- `typoBudget(word: string): 0 | 1 | 2`
- `editDistance(a: string, b: string, max: number): number` – odległość OSA (Damerau), zwraca `max + 1`, gdy większa niż `max`.
- `fuzzyWordMatch(queryWord: string, word: string): boolean` – `editDistance(q, w, typoBudget(q)) <= typoBudget(q)`; obie wartości już po `foldText`.

- [ ] Test: `typoBudget('abc')===0`, `typoBudget('kult')===1`, `typoBudget('nevermind')===2`; `editDistance('metalica','metallica',2)===1`;
  `editDistance('pupets','puppets',1)===1`; przestawienie `editDistance('nirvnaa','nirvana',2)===1`; `editDistance('abc','xyz',1)===2`;
  `fuzzyWordMatch('metalica','metallica')`, `!fuzzyWordMatch('ok','ak')`, `!fuzzyWordMatch('kult','kilo')` (2 błędy przy budżecie 1).
- [ ] Uruchom: `npx jest src/search` → FAIL (brak modułu).
- [ ] Implementacja (DP z wcześniejszym wyjściem, gdy różnica długości > max).
- [ ] `npx jest src/search` → PASS; commit.

### Task 2: Rozmyte zapytanie MusicBrainz

**Files:** Modify `src/musicbrainz/client.ts`, Test `src/musicbrainz/__tests__/client.test.ts`

**Interfaces – Produces:** `searchReleasesPage(query: { text?: string; barcode?: string; fuzzy?: boolean }): Promise<SearchPage>`

- [ ] Test: dla `{ text: 'Metalica AC/DC u2', fuzzy: true }` URL zawiera zapytanie
  `release:(metalica~1 ac\/dc~1 u2) OR artist:(metalica~1 ac\/dc~1 u2)^2`; bez `fuzzy` zapytanie bez zmian.
- [ ] FAIL → implementacja (dopisek `~${typoBudget(słowo)}` po escapowaniu, budżet liczony z `foldText` słowa) → PASS; commit.

### Task 3: Decyzja o drugim zapytaniu, ranking z tolerancją, ekran dodawania

**Files:** Modify `src/add/searchRanking.ts`, `src/app/add/index.tsx`; Test `src/add/__tests__/searchRanking.test.ts`

**Interfaces – Produces:** `needsFuzzyRetry(query: string, results: ReleaseCandidate[]): boolean` – true, gdy zapytanie ma słowo z budżetem > 0
i żaden wynik nie zawiera wszystkich słów (dokładnie lub ostatnie jako początek wyrazu).

- [ ] Test `needsFuzzyRetry`: `[]` + „metalica” → true; wynik „Master of Puppets – Metallica” + „metallica puppets” → false;
  ten sam wynik + „metalica pupets” → true; „u2” + `[]` → false.
- [ ] Test `rankCandidates('metalica master of pupets', [c('Load','Metallica'), c('Master of Puppets','Metallica'), c('Pupets','Zespół')])`
  → pierwszy „Master of Puppets – Metallica”; dokładne trafienie nad rozmytym:
  `rankCandidates('kult', [c('Kilt','X'), c('Spokojnie','Kult')])[0].title === 'Spokojnie'`.
- [ ] FAIL → implementacja: w `score` słowo pasujące tylko rozmyto daje 0,9 do pokrycia (`fuzzyWordMatch`) → PASS.
- [ ] Ekran: po wynikach tekstowych, gdy `needsFuzzyRetry` – drugie `searchReleasesPage({ text, fuzzy: true })` (z kontrolą `requestId`);
  wyniki niepuste → stan `done` z `similar: true` i komunikat nad listą; błąd/puste → wyniki pierwszego. Commit.

### Task 4: Półka – drugi, rozmyty przebieg

**Files:** Modify `src/shelf/filterShelf.ts`, `src/app/index.tsx`; Test `src/shelf/__tests__/filterShelf.test.ts`

**Interfaces – Produces:** `ShelfHit = ShelfItem & { matchedTrack?: string; similar?: true }`

- [ ] Test (dane z pliku testu): `query: 'beatels'` → `['abbey','help']` z `similar: true`; `query: 'beatles'` → bez `similar`;
  `query: 'abbey'` nie zwraca podobnych innych płyt; `query: 'ak'` → `[]`; rozmyty utwór: w `rich` `query: 'karma polise'` → `ok` z `matchedTrack`.
- [ ] FAIL → implementacja: wyrazy tytułu+artysty i utworów (podział jak w `words` z searchRanking) w `Prepared`;
  przebieg rozmyty tylko gdy dokładny dał 0 trafień i zapytanie niepuste; ostatnie słowo dopasowuje też początek wyrazu → PASS.
- [ ] Ekran półki: gdy `visible[0]?.similar` – tekst „Brak dokładnych wyników – pokazuję podobne” nad listą (w nagłówku listy). Commit.

### Task 5: Weryfikacja

- [ ] `npm run typecheck && npm run lint && npm test` → wszystko zielone; push, PR.
