import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { appLog, errorText } from '@/log/log';

import type { AlbumQuery, DeezerAlbum } from './deezer';
import { matchTracks, type ShelfTrack } from './matchTracks';
import type { PreviewPlayer } from './player';

/** Dane płyty potrzebne do znalezienia fragmentów. */
export interface PreviewAlbum {
  barcode: string | null | undefined;
  artistCredit: string;
  title: string;
  tracks: ShelfTrack[];
}

export interface PreviewDeps {
  find: (query: AlbumQuery) => Promise<DeezerAlbum | null>;
  player: PreviewPlayer;
}

export interface TrackPreviews {
  /** `loading` – szukanie w Deezerze, `ready` – jest co najmniej jeden fragment, `none` – brak (także offline). */
  status: 'loading' | 'ready' | 'none';
  /** Dla każdego utworu (kolejność jak w płycie): czy jest fragment. */
  available: boolean[];
  /** Indeks utworu w odtwarzaczu (grającego albo zapauzowanego) albo `null`. */
  current: number | null;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  /** Bieżącego fragmentu nie udało się odtworzyć (stuknięcie próbuje ponownie). */
  failed: boolean;
  /** Stuknięcie przycisku utworu: start, pauza albo wznowienie. */
  toggle(index: number): void;
  stop(): void;
  /** Przewinięcie grającego fragmentu (sekundy, przycinane do długości fragmentu). */
  seek(seconds: number): void;
}

/** Odsłuch 30-sekundowych fragmentów utworów płyty; po końcu fragmentu gra następny dostępny. */
export function useTrackPreviews(album: PreviewAlbum | null | undefined, deps: PreviewDeps): TrackPreviews {
  const { find, player } = deps;
  // Fragmenty znalezione dla płyty opisanej kluczem `key` (inny klucz = jeszcze szukamy).
  const [found, setFoundState] = useState<{ key: string; urls: (string | null)[] } | null>(null);
  const [current, setCurrentState] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState({ positionSec: 0, durationSec: 0 });

  // Kopie stanu dla słuchacza odtwarzacza (zdarzenia przychodzą poza renderem).
  const urlsRef = useRef<(string | null)[]>([]);
  const currentRef = useRef(current);
  const durationRef = useRef(0);
  const setCurrent = useCallback((index: number | null) => {
    currentRef.current = index;
    setCurrentState(index);
  }, []);

  // Nowe pobranie tylko, gdy zmieni się płyta (a nie przy każdym odświeżeniu obiektu z bazy).
  const titles = album?.tracks.map((t) => t.title).join('\n');
  const key = album ? [album.barcode ?? '', album.artistCredit, album.title, titles].join('\u0000') : null;
  const urls = found && found.key === key ? found.urls : [];
  const status: TrackPreviews['status'] = !key
    ? 'none'
    : found?.key !== key
      ? 'loading'
      : urls.some(Boolean)
        ? 'ready'
        : 'none';

  useEffect(() => {
    const a = album;
    urlsRef.current = [];
    if (!key || !a) return;
    let cancelled = false;
    const done = (next: (string | null)[]) => {
      if (cancelled) return;
      urlsRef.current = next;
      setFoundState({ key, urls: next });
    };
    find({ barcode: a.barcode, artist: a.artistCredit, title: a.title, tracks: a.tracks })
      .then((hit) => done(hit ? matchTracks(a.tracks, hit.tracks) : a.tracks.map(() => null)))
      .catch((e: unknown) => {
        appLog.warn('odsłuch', `Szukanie w Deezerze: ${errorText(e)}`);
        done([]);
      });
    return () => {
      cancelled = true;
    };
    // `key` opisuje płytę – sam obiekt płyty zmienia się przy każdym odczycie z bazy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, find]);

  const playAt = useCallback(
    (index: number) => {
      const url = urlsRef.current[index];
      if (!url) return;
      setCurrent(index);
      durationRef.current = 0;
      setPosition({ positionSec: 0, durationSec: 0 });
      setPlaying(true);
      setFailed(false);
      player.play(url);
    },
    [player, setCurrent],
  );

  const stop = useCallback(() => {
    if (currentRef.current === null) return;
    player.stop();
    setCurrent(null);
    setPlaying(false);
    setFailed(false);
  }, [player, setCurrent]);

  useEffect(
    () =>
      player.subscribe((s) => {
        const index = currentRef.current;
        if (index === null) return;
        if (s.error) {
          setPlaying(false);
          setFailed(true);
          return;
        }
        if (s.finished) {
          const next = urlsRef.current.findIndex((u, i) => i > index && u);
          if (next >= 0) playAt(next);
          else stop();
          return;
        }
        setPlaying(s.playing);
        durationRef.current = s.durationSec;
        setPosition({ positionSec: s.positionSec, durationSec: s.durationSec });
      }),
    [player, playAt, stop],
  );

  // Zatrzymanie przy wyjściu z ekranu i pauza, gdy aplikacja schodzi w tło.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && currentRef.current !== null) player.pause();
    });
    return () => {
      sub.remove();
      if (currentRef.current !== null) player.stop();
    };
  }, [player]);

  const toggle = useCallback(
    (index: number) => {
      if (index !== currentRef.current || failed) {
        playAt(index);
      } else if (playing) {
        player.pause();
        setPlaying(false);
      } else {
        player.resume();
        setPlaying(true);
      }
    },
    [failed, playAt, player, playing],
  );

  const seek = useCallback(
    (seconds: number) => {
      if (currentRef.current === null) return;
      const duration = durationRef.current;
      const target = Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
      player.seekTo(target);
      setPosition({ positionSec: target, durationSec: duration });
    },
    [player],
  );

  const available = (album?.tracks ?? []).map((_, i) => !!urls[i]);

  return { status, available, current, playing, failed, ...position, toggle, stop, seek };
}
