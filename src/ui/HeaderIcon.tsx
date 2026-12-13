import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Ikona w nagłówku ekranu; `label` to nazwa dla czytnika ekranu, `badge` – kropka „dostępna aktualizacja”. */
export function HeaderIcon({
  icon,
  label,
  onPress,
  badge = false,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  badge?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, dostępna aktualizacja` : label}
      hitSlop={8}
      style={({ pressed }) => ({ padding: 6, borderRadius: 20, opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
      {badge ? (
        <View
          testID="header-icon-badge"
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: colors.accent,
          }}
        />
      ) : null}
    </Pressable>
  );
}
