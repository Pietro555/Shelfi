import { useEffect, useRef } from 'react';

/**
 * `deleteFile` powinno mieć stałą tożsamość (funkcja modułu).
 * Okładka pobrana do podglądu wydania jest kasowana, gdy użytkownik wyjdzie bez dodania płyty.
 * Flaga „dodano” jest w ref, a sprzątanie tylko przy odmontowaniu lub zmianie ścieżki – inaczej
 * cleanup poprzedniego renderu (ze starą wartością stanu) skasowałby plik właśnie dodanej płyty.
 */
export function usePreviewCoverCleanup(path: string | null, deleteFile: (p: string | null) => void) {
  const added = useRef(false);

  useEffect(
    () => () => {
      if (path && !added.current) deleteFile(path);
    },
    [path, deleteFile],
  );

  return { markAdded: () => (added.current = true) };
}
