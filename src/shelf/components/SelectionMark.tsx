import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Znaczek ✓ i ramka na zaznaczonej płycie (tryb zaznaczania wielu). Kładziony na okładkę lub grzbiet. */
export function SelectionMark({
  size = 22,
  radius = 0,
  center = false,
}: {
  size?: number;
  radius?: number;
  /** Znaczek na środku u góry (wąski grzbiet) zamiast w prawym rogu. */
  center?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      testID="selection-mark"
      style={[
        StyleSheet.absoluteFill,
        styles.frame,
        { borderColor: colors.accent, borderRadius: radius, alignItems: center ? 'center' : 'flex-end' },
      ]}
    >
      <View
        style={[
          styles.badge,
          center && styles.badgeCenter,
          { backgroundColor: colors.accent, width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Ionicons name="checkmark" size={size * 0.75} color="#FFFFFF" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderWidth: 3 },
  badge: { margin: 4, alignItems: 'center', justifyContent: 'center' },
  badgeCenter: { margin: 0, marginTop: 14 },
});
