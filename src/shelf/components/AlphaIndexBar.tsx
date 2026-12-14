import { useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';

import { ALPHABET } from '../alphaIndex';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

/** Szerokość paska; listy obok zostawiają tyle miejsca z prawej (`ALPHA_INDEX_INSET`). */
const WIDTH = 24;
export const ALPHA_INDEX_INSET = 14;

interface Props {
  /** Litery, które mają płyty; pozostałe są wyszarzone. */
  available: ReadonlySet<string>;
  onSelect: (letter: string) => void;
}

/** Najbliższa litera z płytami: ta sama, następna, a gdy brak – poprzednia. */
export function nearestAvailable(index: number, available: ReadonlySet<string>): string | null {
  for (let i = index; i < ALPHABET.length; i++) if (available.has(ALPHABET[i])) return ALPHABET[i];
  for (let i = index - 1; i >= 0; i--) if (available.has(ALPHABET[i])) return ALPHABET[i];
  return null;
}

/**
 * Pionowy pasek „# A–Z” przy prawej krawędzi listy. Stuknięcie lub przeciąganie palcem wybiera literę,
 * a w trakcie na środku widać dużą literę. Rodzic musi mieć `position: relative` (domyślne) i `flex: 1`.
 */
export function AlphaIndexBar({ available, onSelect }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { paddingBottom } = useBottomPadding(8);
  const [height, setHeight] = useState(0);
  const [current, setCurrent] = useState<string | null>(null);
  const last = useRef<string | null>(null);

  const pick = (e: GestureResponderEvent) => {
    if (height <= 0) return;
    const index = Math.min(
      ALPHABET.length - 1,
      Math.max(0, Math.floor((e.nativeEvent.locationY / height) * ALPHABET.length)),
    );
    const letter = nearestAvailable(index, available);
    if (letter === null || letter === last.current) return;
    last.current = letter;
    setCurrent(letter);
    onSelect(letter);
  };
  const release = () => {
    last.current = null;
    setCurrent(null);
  };

  return (
    <>
      {current !== null ? (
        <View style={styles.bubbleWrap} pointerEvents="none">
          <View style={styles.bubble} testID="alpha-index-bubble">
            <Text style={styles.bubbleText}>{current}</Text>
          </View>
        </View>
      ) : null}
      <View
        style={[styles.bar, { bottom: paddingBottom }]}
        testID="alpha-index"
        accessibilityLabel="Indeks liter"
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderRelease={release}
        onResponderTerminate={release}
      >
        {/* Litery nie łapią dotyku, więc locationY zawsze liczy się względem całego paska. */}
        <View style={styles.letters} pointerEvents="none">
          {ALPHABET.map((letter) => (
            <Text key={letter} style={[styles.letter, !available.has(letter) && styles.letterOff]}>
              {letter}
            </Text>
          ))}
        </View>
      </View>
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: { position: 'absolute', right: 0, top: 8, width: WIDTH },
    letters: { flex: 1, justifyContent: 'space-between', alignItems: 'center' },
    letter: { fontSize: 11, fontWeight: '700', color: t.colors.accent, lineHeight: 13 },
    letterOff: { color: t.colors.textMuted, opacity: 0.4 },
    bubbleWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    bubble: {
      width: 72,
      height: 72,
      borderRadius: t.radius.l,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      opacity: 0.9,
    },
    bubbleText: { color: t.colors.onPrimary, fontSize: 36, fontWeight: '700' },
  });
