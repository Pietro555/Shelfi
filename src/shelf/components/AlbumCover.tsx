import { Image, StyleSheet, Text, View } from 'react-native';

interface Props {
  title: string;
  coverPath: string | null;
  size: number;
}

/** Okładka albumu albo zastępczy kafelek z tytułem, gdy okładki brak. */
export function AlbumCover({ title, coverPath, size }: Props) {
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

const styles = StyleSheet.create({
  cover: { borderRadius: 6, backgroundColor: '#ddd' },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: '#2f3b4c',
  },
  placeholderText: { color: '#fff', fontWeight: '600', textAlign: 'center' },
});
