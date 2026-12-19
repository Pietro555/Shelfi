import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  TextInput,
} from 'react-native';

import { revealDelta } from '@/keyboard/revealDelta';

const MARGIN = 16;

/**
 * Przewijany formularz, którego pól nie zasłania klawiatura. Android w trybie edge-to-edge (wymuszonym od SDK 54)
 * nie zmniejsza już okna przy klawiaturze, więc ScrollView nie wie, że dół ekranu jest zakryty: nie da się
 * przewinąć do ostatnich pól, a pole pod kursorem zostaje pod klawiaturą.
 *
 * Hook dodaje pod treścią miejsce o wysokości klawiatury i po pokazaniu klawiatury, zmianie pola albo wzroście
 * treści (pisanie w polu wielowierszowym) przewija tak, by pole z kursorem było nad klawiaturą.
 */
export function useKeyboardAwareScroll() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const reveal = useCallback(() => {
    const kbTop = keyboardTop.current;
    const input = TextInput.State.currentlyFocusedInput();
    const scroll = scrollRef.current;
    const native = scroll?.getNativeScrollRef();
    if (kbTop == null || !input || !scroll || !native) return;
    native.measureInWindow((_x, svTop, _w, svHeight) => {
      input.measureInWindow((_ix, top, _iw, height) => {
        const delta = revealDelta({
          top,
          bottom: top + height,
          visibleTop: svTop,
          visibleBottom: Math.min(svTop + svHeight, kbTop),
          margin: MARGIN,
        });
        if (delta !== 0) scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      });
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      setKeyboardHeight(e.endCoordinates.height);
      // Po dodaniu miejsca pod treścią, żeby było dokąd przewinąć.
      requestAnimationFrame(reveal);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [reveal]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  return {
    scrollRef,
    /** Wysokość klawiatury (0 gdy schowana) – do dolnego odstępu treści. */
    keyboardHeight,
    /** Do `onFocus` pól: przy otwartej klawiaturze przejście do innego pola nie wywołuje zdarzeń klawiatury. */
    reveal,
    scrollProps: {
      onScroll,
      scrollEventThrottle: 16,
      // Pole wielowierszowe rośnie przy pisaniu i jego dół mógłby zejść pod klawiaturę.
      onContentSizeChange: reveal,
    },
  };
}
