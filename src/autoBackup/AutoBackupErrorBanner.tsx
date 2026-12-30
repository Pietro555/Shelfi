import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { KeyValueStore } from '@/settings/kvStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

import { useAutoBackupError } from './useAutoBackupError';

const TITLE = 'Automatyczna kopia nie działa';

/** Pasek na półce po nieudanej automatycznej kopii; znika po udanej kopii albo po jej wyłączeniu. */
export function AutoBackupErrorBanner({ store, onPress }: { store: KeyValueStore | null; onPress: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const error = useAutoBackupError(store);
  if (!error) return null;
  return (
    <Pressable
      style={styles.banner}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${TITLE}. ${error}`}
      accessibilityHint="Otwiera ekran „Kopia zapasowa”"
    >
      <Ionicons name="warning-outline" size={22} color={colors.warningText} />
      <View style={styles.texts}>
        <Text style={styles.title}>{TITLE}</Text>
        <Text style={styles.text} numberOfLines={3}>
          {error}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.warningText} />
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: 12,
      marginTop: 8,
      padding: 12,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.warningBg,
    },
    texts: { flex: 1 },
    title: { color: t.colors.warningText, fontWeight: '600' },
    text: { color: t.colors.warningText, fontSize: 13, lineHeight: 18 },
  });
