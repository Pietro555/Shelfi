# Etap 12: ekran artysty – plan

Spec: `docs/superpowers/specs/2026-12-13-etap-12-artysta-design.md`. Wykonanie natywne, TDD, recenzja gałęzi na końcu.

1. **Klient MB** – `browseReleaseGroups(artistMbid, offset)` w `src/musicbrainz/client.ts`; test URL-a
   (`artist`, `type=album|ep`, `limit=100`, `offset`, `fmt=json`).
2. **`src/artist/discography.ts`** – `fetchDiscography(browse, mbid)`: stronicowanie (maks. 5 stron, stop gdy
   offset ≥ count), mapowanie na `DiscographyEntry { id, title, year, studio }`, sortowanie rok → tytuł.
   Testy na fałszywym `browse`.
3. **`src/artist/matchDiscography.ts`** – `buildArtistRows(owned, entries | null, { includeOther })` →
   `{ rows, ownedCount, totalCount }`; dopasowanie po grupie wydań, potem po tytule; niedopasowane posiadane jako
   osobne wiersze; `filterRows(rows, 'ALL'|'OWNED'|'MISSING')`. Testy jednostkowe.
4. **`src/artist/artistShelf.ts`** – `getArtistShelf(db, name)` → `{ name, imagePath, mbid, albums: OwnedAlbum[] }`
   (dopasowanie artysty po `foldText(artistCredit)`). Testy na `createTestDb()`.
5. **`src/artist/useDiscography.ts`** – hook ze stanem `loading | ready | error | unavailable`, cache w pamięci,
   `retry`. Zależność `browse` wstrzykiwana (domyślnie wspólny klient z `@/add/services`).
6. **`src/artist/components/ArtistView.tsx`** – widok (nagłówek, licznik, filtr, przełącznik, lista, stany);
   test ekranu w `src/__tests__/ArtistView.test.tsx`.
7. **Trasa** `src/app/artist/[name].tsx` + wpis w `_layout.tsx` (tytuł „Artysta”).
8. **Wejście** – `ShelfByArtist` dostaje `onArtistPress`; `src/app/index.tsx` przekazuje
   `router.push('/artist/[name]')`. Test w `ShelfByArtist.test.tsx`.
9. Weryfikacja `npm run typecheck && npm run lint && npm test`, recenzja gałęzi, PR.
