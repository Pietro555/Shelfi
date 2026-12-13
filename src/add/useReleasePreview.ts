import { useEffect, useRef, useState } from 'react';

import type { NewAlbum } from '@/shelf/types';

import { applyExtrasPatch, type ExtrasPatch } from './releaseExtras';

interface Deps {
  loadRelease: (mbid: string) => Promise<NewAlbum>;
  loadExtras: (
    album: NewAlbum,
    on: { patch: (p: ExtrasPatch) => void; file: (path: string) => void; discard: (path: string) => void },
  ) => Promise<void>;
  deleteFile: (path: string) => void;
}

/** Stan jednego otwarcia podglądu, poza renderem (refy), żeby sprzątanie i „Dodaj” widziały aktualne dane. */
interface Session {
  album: NewAlbum | null;
  extras: Promise<void> | null;
  /** Pliki pobrane do podglądu (bez zdjęć artystów z bazy). */
  files: string[];
  added: boolean;
  disposed: boolean;
}

/**
 * Podgląd wydania: album widać zaraz po pobraniu z MusicBrainz, a okładka, zdjęcie płyty i opisy artystów
 * doładowują się w tle. Pobrane pliki są kasowane przy wyjściu bez dodania płyty – także te, które dotrą później.
 * `deps` musi mieć stałą tożsamość (np. `useMemo`).
 */
export function useReleasePreview(mbid: string, deps: Deps) {
  const [album, setAlbum] = useState<NewAlbum | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [extrasLoading, setExtrasLoading] = useState(true);
  const session = useRef<Session | null>(null);

  useEffect(() => {
    const s: Session = { album: null, extras: null, files: [], added: false, disposed: false };
    session.current = s;

    deps.loadRelease(mbid).then(
      (release) => {
        if (s.disposed) return;
        s.album = release;
        setAlbum(release);
        s.extras = deps
          .loadExtras(release, {
            patch: (p) => {
              if (s.disposed || !s.album) return;
              s.album = applyExtrasPatch(s.album, p);
              setAlbum(s.album);
            },
            file: (path) => {
              if (s.disposed && !s.added) {
                deps.deleteFile(path);
              } else {
                s.files.push(path);
              }
            },
            discard: (path) => deps.deleteFile(path),
          })
          .catch(() => undefined)
          .then(() => {
            if (!s.disposed) setExtrasLoading(false);
          });
      },
      (e: unknown) => {
        if (!s.disposed) setError(e);
      },
    );

    return () => {
      s.disposed = true;
      if (!s.added) {
        for (const path of s.files) deps.deleteFile(path);
        s.files = [];
      }
    };
  }, [mbid, deps]);

  /** Czeka na koniec doładowania i zwraca aktualny album; `null`, gdy ekran zamknięto w międzyczasie. */
  const waitForExtras = async (): Promise<NewAlbum | null> => {
    const s = session.current;
    if (!s) return null;
    await s.extras;
    return s.disposed ? null : s.album;
  };

  const markAdded = () => {
    if (session.current) session.current.added = true;
  };

  return { album, error, extrasLoading, waitForExtras, markAdded };
}
