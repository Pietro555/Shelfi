import { useCallback, useEffect, useMemo, useState } from 'react';

import { choiceSetting, defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

import { SOUND_LEVELS, type SoundLevel } from './sounds';

const DEFAULT: SoundLevel = 'scanner';
const setting = choiceSetting<SoundLevel>('shelfi.sounds', SOUND_LEVELS, DEFAULT);

/** Ostatnio odczytane albo wybrane ustawienie – odtwarzanie nie czyta magazynu przy każdym dźwięku. */
let cached: SoundLevel | null = null;
const listeners = new Set<(level: SoundLevel) => void>();

/** Ustawienie dźwięków do sprawdzenia przy odtwarzaniu (poza komponentami). */
export function currentSoundLevel(store: KeyValueStore | null = defaultKvStore()): SoundLevel {
  if (cached === null) cached = store ? setting.load(store) : DEFAULT;
  return cached;
}

/** Ustawienie dźwięków zapamiętane na telefonie; zmiana obowiązuje od razu we wszystkich ekranach. */
export function useSoundLevel(store?: KeyValueStore | null): [SoundLevel, (level: SoundLevel) => void] {
  const kv = useMemo(() => (store === undefined ? defaultKvStore() : store), [store]);
  const [level, setLevelState] = useState<SoundLevel>(() => (kv ? setting.load(kv) : DEFAULT));

  useEffect(() => {
    listeners.add(setLevelState);
    let cancelled = false;
    let changed = false;
    const onChange = () => {
      changed = true;
    };
    listeners.add(onChange);
    // Web: baza startuje w tle, więc odczyt synchroniczny mógł dać wartość domyślną.
    if (kv) {
      setting.loadAsync(kv).then((saved) => {
        if (!cancelled && saved && !changed) {
          cached = saved;
          setLevelState(saved);
        }
      });
    }
    return () => {
      cancelled = true;
      listeners.delete(setLevelState);
      listeners.delete(onChange);
    };
  }, [kv]);

  const setLevel = useCallback(
    (next: SoundLevel) => {
      try {
        if (kv) setting.save(kv, next);
      } catch {
        // zapis się nie udał – wybór działa do końca sesji
      }
      cached = next;
      listeners.forEach((listener) => listener(next));
    },
    [kv],
  );

  return [level, setLevel];
}
