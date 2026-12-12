import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReleaseCandidate } from '@/musicbrainz/types';

interface Props {
  results: ReleaseCandidate[];
  onSelect: (mbid: string) => void;
  onManual: () => void;
  /** Etykieta przycisku przy braku wyników (domyślnie „Dodaj ręcznie”). */
  manualLabel?: string;
}

export function candidateMeta(c: ReleaseCandidate): string {
  return [c.year, c.country, c.formats.join(' + ') || null, c.label].filter(Boolean).join(' · ');
}

/** Lista wydań znalezionych w MusicBrainz. */
export function SearchResults({ results, onSelect, onManual, manualLabel = 'Dodaj ręcznie' }: Props) {
  if (results.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Nic nie znaleziono</Text>
        <Pressable style={styles.button} onPress={onManual} accessibilityRole="button">
          <Text style={styles.buttonText}>{manualLabel}</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <FlatList
      data={results}
      keyExtractor={(c) => c.mbid}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => onSelect(item.mbid)} accessibilityRole="button">
          <Image source={{ uri: item.thumbnailUrl }} style={styles.thumb} />
          <View style={styles.texts}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            <Text numberOfLines={1}>{item.artistCredit}</Text>
            <Text style={styles.meta} numberOfLines={1}>
              {candidateMeta(item)}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  thumb: { width: 56, height: 56, borderRadius: 4, backgroundColor: '#2f3b4c' },
  texts: { flex: 1, gap: 2 },
  title: { fontWeight: '600' },
  meta: { color: '#666', fontSize: 12 },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#ccc',
    marginLeft: 80,
  },
  empty: { alignItems: 'center', gap: 12, padding: 24 },
  emptyText: { color: '#666' },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2f3b4c',
  },
  buttonText: { fontWeight: '600' },
});
