import { Image, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

interface Props {
  name: string;
  imagePath: string | null;
  size: number;
}

/** Inicjały artysty: pierwsze litery dwóch pierwszych słów (bez „The”). */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => w && !/^the$/i.test(w));
  return (words.length > 0 ? words : [name])
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Okrągłe zdjęcie artysty, a bez zdjęcia kółko z inicjałami. */
export function ArtistAvatar({ name, imagePath, size }: Props) {
  const styles = useThemedStyles(makeStyles);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (imagePath) {
    return <Image source={{ uri: imagePath }} style={round} accessibilityLabel={`Zdjęcie: ${name}`} />;
  }
  return (
    <View style={[styles.placeholder, round]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials(name)}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    placeholder: { backgroundColor: t.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
    initials: { color: t.colors.accent, fontWeight: '700' },
  });
