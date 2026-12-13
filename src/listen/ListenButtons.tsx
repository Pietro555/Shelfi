import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/ui/Text';

import type { ListenLinks } from './listenLinks';

// Barwy serwisów (logo zgodnie z ich zasadami: na zieleni Spotify czarne, na czerwieni YouTube białe).
const BRANDS = {
  spotify: { label: 'Spotify', a11y: 'Posłuchaj w Spotify', icon: 'spotify', bg: '#1DB954', fg: '#000000' },
  youtube: { label: 'YouTube', a11y: 'Posłuchaj w YouTube', icon: 'youtube-play', bg: '#CC0000', fg: '#FFFFFF' },
} as const;

/** Przyciski „Posłuchaj” w barwach Spotify i YouTube. */
export function ListenButtons({ links }: { links: ListenLinks }) {
  return (
    <View style={styles.row}>
      {(['spotify', 'youtube'] as const).map((id) => {
        const b = BRANDS[id];
        return (
          <Pressable
            key={id}
            onPress={() => Linking.openURL(links[id]).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={b.a11y}
            style={({ pressed }) => [styles.button, { backgroundColor: b.bg, opacity: pressed ? 0.85 : 1 }]}
          >
            <FontAwesome name={b.icon} size={20} color={b.fg} />
            <Text style={[styles.label, { color: b.fg }]}>{b.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  button: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  label: { fontWeight: '700', fontSize: 16 },
});
