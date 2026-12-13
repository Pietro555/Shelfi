import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

interface Props {
  title: string;
  coverPath: string | null;
  size: number;
}

/** Okładka albumu albo zastępczy kafelek z tytułem, gdy okładki brak. */
export function AlbumCover({ title, coverPath, size }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  if (coverPath) {
    return (
      <Image
        testID="album-cover-image"
        source={{ uri: coverPath }}
        style={[styles.cover, { width: size, height: size }]}
        accessibilityLabel={`Okładka: ${title}`}
      />
    );
  }
  return (
    <View style={[styles.cover, styles.placeholder, { width: size, height: size }]}>
      <Ionicons name="disc-outline" size={Math.min(40, size * 0.3)} color={colors.textMuted} />
      {size >= 100 ? (
        <Text style={styles.placeholderText} numberOfLines={3}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    cover: {
      borderRadius: t.radius.m,
      backgroundColor: t.colors.surfaceAlt,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.colors.border,
    },
    placeholder: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10 },
    placeholderText: { color: t.colors.textMuted, fontWeight: '600', textAlign: 'center' },
  });
