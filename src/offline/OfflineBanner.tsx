import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { useOfflineMode } from './offlineMode';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.m,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.space(3),
      gap: t.space(2),
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space(2) },
    text: { flex: 1, color: t.colors.text, fontSize: 14, lineHeight: 19 },
  });

/** Informacja na ekranach, które potrzebują internetu: tryb offline jest włączony (z przyciskiem do wyłączenia). */
export function OfflineBanner({ text }: { text: string }) {
  const [offline, setOffline] = useOfflineMode();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  if (!offline) return null;
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <View style={styles.row}>
        <Ionicons name="cloud-offline-outline" size={22} color={colors.textMuted} />
        <Text style={styles.text}>{text}</Text>
      </View>
      <Button label="Wyłącz tryb offline" variant="secondary" icon="cloud-outline" onPress={() => setOffline(false)} />
    </View>
  );
}
