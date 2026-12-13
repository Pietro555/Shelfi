import { Image, StyleSheet, View } from 'react-native';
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
      <Text style={styles.placeholderText} numberOfLines={4}>
        {title}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    cover: { borderRadius: 6, backgroundColor: t.colors.surfaceAlt },
    placeholder: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 8,
      backgroundColor: t.colors.primary,
    },
    placeholderText: { color: t.colors.onPrimary, fontWeight: '600', textAlign: 'center' },
  });
