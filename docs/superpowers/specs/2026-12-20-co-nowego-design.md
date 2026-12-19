# „Co nowego” po aktualizacji – projekt

Data: 2026-12-20. Status: do akceptacji.

## Cel

Po zainstalowaniu nowej wersji Shelfi przy pierwszym uruchomieniu pokazuje okno „Co nowego w wersji X.Y.Z”
z treścią opisu wydania z GitHub Releases. Bez nowych bibliotek.

## Kiedy się pokazuje

- Aplikacja pamięta ostatnio „widzianą” wersję (klucz `shelfi.whatsNew.seen` w `expo-sqlite/kv-store`).
- Start z wersją nowszą niż zapamiętana → pobranie opisów i pokazanie okna. Po zamknięciu zapis bieżącej wersji.
- **Świeża instalacja** (brak klucza): okno się nie pokazuje, tylko zapis wersji. Nowy użytkownik nie potrzebuje listy zmian.
  Wyjątek: kto aktualizuje z wersji sprzed tej funkcji, też nie ma klucza. Rozpoznamy go po niepustej kolekcji
  → okno pokaże opis tylko bieżącej wersji (poprzedniej nie znamy).
- **Przeskoczone wersje** (np. 1.3.3 → 1.5.0): jedno okno z opisami wszystkich wersji nowszych od zapamiętanej, od najnowszej.
- **Brak internetu** przy pierwszym starcie: okno się nie pokazuje, wersja nie jest zapisywana, kolejny start spróbuje znów
  (najwyżej przez 7 dni od wykrycia, potem odpuszczamy, żeby nie wyskakiwało miesiąc później).

## Skąd treść

- Jedno zapytanie `GET /repos/Pietro555/Shelfi/releases?per_page=20` (bez klucza, ten sam User-Agent co przy aktualizacjach).
  Bierzemy wydania o wersji > zapamiętanej i ≤ zainstalowanej, bez szkiców i prerelease.
- Sekcja `## Instalacja` jest pomijana (dotyczy pobrania APK, po instalacji zbędna).
- Opis nie jest zapisywany na stałe: jest na GitHubie, a w aplikacji można go otworzyć znów (niżej).

## Wygląd

- Ekran `src/app/whats-new.tsx` jako modal (Expo Router, `presentation: 'modal'`): tytuł „Co nowego”, dla każdej wersji
  nagłówek „Wersja 1.4.0” i treść, na dole przycisk „Super, dzięki”.
- Prosty renderer Markdown we własnym kodzie (`src/whatsNew/markdown.ts` → bloki): akapit, `##` nagłówek, punkt `- `/`* `,
  **pogrubienie**, `kod` jako zwykły tekst, linki `[tekst](url)` jako sam tekst. Inne znaczniki zostają jako tekst.
  Wystarcza na nasze opisy wydań (taki format mają wszystkie od v1.0.0).
- Ustawienia → O aplikacji: link „Co nowego w tej wersji” otwiera ten sam ekran (pobiera opis bieżącej wersji;
  bez internetu komunikat „Nie udało się pobrać opisu. Sprawdź internet.”).

## Expo Go i testy

- W Expo Go wersja to ta z `package.json`, więc okno pokaże się tylko przy zmianie wersji. Do testu: Narzędzia deweloperskie →
  „Pokaż Co nowego” (opis bieżącej wersji) i „Zapomnij widzianą wersję” (symulacja aktualizacji z 1.3.3).
- Uwaga: opis wersji, której jeszcze nie ma na GitHubie, się nie pobierze (np. bieżąca 1.3.3 → pokaże opis 1.3.3).

## Kod

- `src/whatsNew/markdown.ts` – parser do bloków (TDD).
- `src/whatsNew/releaseNotes.ts` – pobranie listy wydań, filtr wersji, wycięcie „Instalacja” (TDD, fetch wstrzykiwany).
- `src/whatsNew/whatsNewState.ts` – decyzja „pokazać/nie”, zapis widzianej wersji, limit 7 dni (TDD, kv-store wstrzykiwany).
- `src/whatsNew/useWhatsNewOnStart.ts` – hook w `_layout.tsx`, po decyzji `router.push('/whats-new')`.
- Ekran `src/app/whats-new.tsx` + test ekranu w `src/__tests__/`.
