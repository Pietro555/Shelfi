import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Ikona w nagłówku ekranu; `label` to nazwa dla czytnika ekranu. */
export function HeaderIcon({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => ({ padding: 6, borderRadius: 20, opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}
