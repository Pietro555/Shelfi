import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useTheme } from '@/theme/ThemeProvider';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

interface Props {
  title: string;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  onToggle: () => void;
  onStop: () => void;
  /** Dolne wcięcie (pasek nawigacji systemu). */
  bottomInset: number;
}

/** Pasek odtwarzanego fragmentu przy dolnej krawędzi ekranu płyty. */
export function PreviewBar({ title, playing, positionSec, durationSec, onToggle, onStop, bottomInset }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const progress = durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0;
  return (
    <View style={[styles.bar, { paddingBottom: 8 + bottomInset }]} accessibilityLabel={`Odsłuch: ${title}`}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable
          onPress={onToggle}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pauza' : 'Graj dalej'}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={26} color={theme.colors.accent} />
        </Pressable>
        <View style={styles.texts}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.source}>Fragment 30 s · Deezer</Text>
        </View>
        <Pressable onPress={onStop} hitSlop={8} accessibilityRole="button" accessibilityLabel="Zatrzymaj odsłuch">
          <Ionicons name="close" size={24} color={theme.colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: t.colors.surface,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      elevation: 8,
      shadowColor: '#000',
      shadowOpacity: 0.12,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: -2 },
    },
    track: { height: 3, backgroundColor: t.colors.surfaceAlt },
    fill: { height: 3, backgroundColor: t.colors.accent },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
    texts: { flex: 1 },
    title: { fontWeight: '600' },
    source: { color: t.colors.textMuted, fontSize: 12 },
  });
