import { Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

import { undoPendingDelete, usePendingDelete } from '../pendingDelete';
import { albumCountLabel } from './ShelfByArtist';

/**
 * „Usunięto: … · Cofnij” na dole każdego ekranu przez kilka sekund po usunięciu płyt. Stoi pod ekranami
 * (w `_layout.tsx`), więc niczego nie zasłania i zostaje po powrocie z usuniętej płyty.
 */
export function UndoDeleteBar() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(4);
  const pending = usePendingDelete();
  if (!pending) return null;
  return (
    <View style={[styles.bar, bottomPadding]}>
      <Text style={styles.text} numberOfLines={1} accessibilityLiveRegion="polite">
        {`Usunięto: ${pending.count === 1 ? pending.title : albumCountLabel(pending.count)}`}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Cofnij usunięcie"
        onPress={undoPendingDelete}
      >
        <Text style={styles.buttonText}>Cofnij</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 4,
      paddingLeft: 16,
      paddingRight: 4,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    text: { flex: 1, fontSize: 15 },
    button: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' },
    pressed: { opacity: 0.6 },
    buttonText: { color: t.colors.accent, fontSize: 16, fontWeight: '700' },
  });
