import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

/** Pusty stan listy: ikona płyty i krótki tekst. */
export function EmptyState({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 12, marginTop: 64, paddingHorizontal: 24 }}>
      <Ionicons name="disc-outline" size={48} color={colors.textMuted} />
      <Text style={{ textAlign: 'center', fontSize: 16, color: colors.textMuted }}>{text}</Text>
    </View>
  );
}
