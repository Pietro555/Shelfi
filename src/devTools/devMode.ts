import { useCallback, useMemo, useRef, useState } from 'react';

import { choiceSetting, defaultKvStore } from '@/settings/kvStore';

/** Tryb deweloperski w zainstalowanym APK; w Expo Go narzędzia są dostępne zawsze. */
const setting = choiceSetting<'on' | 'off'>('shelfi.devMode', ['on', 'off'], 'off');

/** Tyle stuknięć w numer wersji (Ustawienia → O aplikacji) włącza tryb. */
export const DEV_MODE_TAPS = 7;
/** Przerwa między stuknięciami, po której liczenie zaczyna się od nowa. */
const TAP_GAP_MS = 1500;

/** `[włączony, zmień]` – ustawienie zapamiętane na telefonie. */
export function useDevMode(): [boolean, (on: boolean) => void] {
  const kv = useMemo(() => defaultKvStore(), []);
  const [on, setOn] = useState(() => (kv ? setting.load(kv) === 'on' : false));
  const set = useCallback(
    (next: boolean) => {
      try {
        if (kv) setting.save(kv, next ? 'on' : 'off');
      } catch {
        // zapis się nie udał – wybór działa do końca wizyty na ekranie
      }
      setOn(next);
    },
    [kv],
  );
  return [on, set];
}

/** Obsługa stuknięć: `onUnlock` po `DEV_MODE_TAPS` szybkich stuknięciach z rzędu. */
export function useSecretTaps(onUnlock: () => void, now: () => number = Date.now): () => void {
  const taps = useRef({ count: 0, last: 0 });
  return () => {
    const at = now();
    const count = at - taps.current.last > TAP_GAP_MS ? 1 : taps.current.count + 1;
    taps.current = { count: count >= DEV_MODE_TAPS ? 0 : count, last: at };
    if (count >= DEV_MODE_TAPS) onUnlock();
  };
}
