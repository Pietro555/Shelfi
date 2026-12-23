import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useTheme } from '@/theme/ThemeProvider';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

interface Props {
  title: string;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  /** Fragmentu nie udało się odtworzyć. */
  failed: boolean;
  onToggle: () => void;
  onStop: () => void;
  /** Przewinięcie fragmentu do podanej sekundy. */
  onSeek: (seconds: number) => void;
  /** Dolne wcięcie (pasek nawigacji systemu). */
  bottomInset: number;
}

/** Pasek odtwarzanego fragmentu przy dolnej krawędzi ekranu płyty. */
export function PreviewBar({
  title,
  playing,
  positionSec,
  durationSec,
  failed,
  onToggle,
  onStop,
  onSeek,
  bottomInset,
}: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [width, setWidth] = useState(0);
  /** Miejsce pod palcem w trakcie przeciągania (0–1); `null` – pokazuje postęp odtwarzacza. */
  const [drag, setDrag] = useState<number | null>(null);
  const progress = drag ?? (durationSec > 0 ? Math.min(1, positionSec / durationSec) : 0);
  const canSeek = durationSec > 0;
  const ratioAt = (e: GestureResponderEvent) =>
    width > 0 ? Math.max(0, Math.min(1, e.nativeEvent.locationX / width)) : 0;
  const seekBy = (delta: number) => onSeek(Math.max(0, Math.min(durationSec, positionSec + delta)));
  return (
    <View style={[styles.bar, { paddingBottom: 8 + bottomInset }]} accessibilityLabel={`Odsłuch: ${title}`}>
      <View
        style={styles.seek}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => canSeek}
        onMoveShouldSetResponder={() => canSeek}
        // Przeciąganie suwaka nie oddaje gestu przewijanej liście.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => setDrag(ratioAt(e))}
        onResponderMove={(e) => setDrag(ratioAt(e))}
        onResponderRelease={(e) => {
          setDrag(null);
          onSeek(ratioAt(e) * durationSec);
        }}
        onResponderTerminate={() => setDrag(null)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Postęp fragmentu"
        accessibilityValue={{ min: 0, max: Math.round(durationSec), now: Math.round(positionSec) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => seekBy(e.nativeEvent.actionName === 'increment' ? 5 : -5)}
      >
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        {canSeek ? (
          <View
            pointerEvents="none"
            style={[styles.thumb, { left: progress * width - THUMB / 2 }, drag !== null && styles.thumbActive]}
          />
        ) : null}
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
          {failed ? (
            <Text style={[styles.source, styles.failed]} accessibilityLiveRegion="polite">
              Nie udało się odtworzyć fragmentu. Spróbuj ponownie.
            </Text>
          ) : (
            <Text style={styles.source}>
              {formatSec(drag !== null ? drag * durationSec : positionSec)} / {formatSec(durationSec)} · Deezer
            </Text>
          )}
        </View>
        <Pressable onPress={onStop} hitSlop={8} accessibilityRole="button" accessibilityLabel="Zatrzymaj odsłuch">
          <Ionicons name="close" size={24} color={theme.colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const THUMB = 14;

/** Sekundy jako m:ss. */
function formatSec(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
    // Wysoki obszar dotyku, cienki pasek na środku.
    seek: { height: 24, justifyContent: 'center', marginHorizontal: 16, marginTop: 4 },
    track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
    fill: { height: 4, backgroundColor: t.colors.accent },
    thumb: {
      position: 'absolute',
      top: (24 - THUMB) / 2,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: t.colors.accent,
    },
    thumbActive: { transform: [{ scale: 1.3 }] },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
    texts: { flex: 1 },
    title: { fontWeight: '600' },
    source: { color: t.colors.textMuted, fontSize: 12 },
    failed: { color: t.colors.danger },
  });
