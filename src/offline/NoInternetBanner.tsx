import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

import { useInternet } from './internet';

/** Ostrzeżenie na ekranach wyszukiwania, gdy telefon nie ma internetu; znika samo po powrocie połączenia. */
export function NoInternetBanner({ text }: { text: string }) {
  const internet = useInternet();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  if (internet !== 'none' && internet !== 'weak') return null;
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={22} color={colors.warningText} />
      <Text style={styles.text}>
        {internet === 'none'
          ? text
          : 'Telefon ma sieć, ale internet może być niedostępny. Wyszukiwanie może się nie udać.'}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space(2),
      padding: t.space(3),
      borderRadius: t.radius.m,
      backgroundColor: t.colors.warningBg,
    },
    text: { flex: 1, color: t.colors.warningText, fontSize: 14, lineHeight: 19 },
  });
