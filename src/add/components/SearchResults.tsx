import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';

import { countryName } from '@/details/releaseInfo';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

interface Props {
  results: ReleaseCandidate[];
  onSelect: (mbid: string) => void;
  onManual: () => void;
  /** Etykieta przycisku przy braku wyników (domyślnie „Dodaj ręcznie”). */
  manualLabel?: string;
  /** Tekst przy braku wyników (domyślnie „Nic nie znaleziono”). */
  emptyText?: string;
  /** Grupy wydań z półki: wydania tych albumów dostają znaczek „Masz ten album”. */
  ownedGroups?: Set<string>;
}

/** „1987 · Europa · CD · Parlophone · Nr kat. CDP 7 46446 2” – dane do rozróżniania wydań. */
export function candidateMeta(c: ReleaseCandidate): string {
  const catalog = c.catalogNumber ? `Nr kat. ${c.catalogNumber}` : null;
  return [c.year, countryName(c.country), c.formats.join(' + ') || null, c.label, catalog].filter(Boolean).join(' · ');
}

/** Lista wydań znalezionych w MusicBrainz. */
export function SearchResults({
  results,
  onSelect,
  onManual,
  manualLabel = 'Dodaj ręcznie',
  emptyText = 'Nic nie znaleziono',
  ownedGroups,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const { colors } = useTheme();
  if (results.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>{emptyText}</Text>
        <Button label={manualLabel} variant="secondary" icon="create-outline" onPress={onManual} />
      </View>
    );
  }
  return (
    <FlatList
      data={results}
      keyExtractor={(c) => c.mbid}
      contentContainerStyle={bottomPadding}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item }) => {
        const owned = item.releaseGroupMbid !== null && (ownedGroups?.has(item.releaseGroupMbid) ?? false);
        return (
          <Pressable
            style={styles.row}
            onPress={() => onSelect(item.mbid)}
            accessibilityRole="button"
            accessibilityLabel={owned ? `${item.title}, masz ten album` : undefined}
          >
            <Image source={{ uri: item.thumbnailUrl }} style={styles.thumb} />
            <View style={styles.texts}>
              <Text style={styles.title} numberOfLines={2}>
                {item.title}
              </Text>
              <Text numberOfLines={1}>{item.artistCredit}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {candidateMeta(item)}
              </Text>
              {owned ? (
                <View style={styles.owned}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
                  <Text style={styles.ownedText}>Masz ten album</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: 'center',
    },
    thumb: { width: 56, height: 56, borderRadius: t.radius.s, backgroundColor: t.colors.surfaceAlt },
    texts: { flex: 1, gap: 2 },
    title: { fontWeight: '600' },
    meta: { color: t.colors.textMuted, fontSize: 12 },
    owned: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    ownedText: { color: t.colors.accent, fontSize: 12, fontWeight: '600' },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.colors.border,
      marginLeft: 80,
    },
    empty: { alignItems: 'center', gap: 12, padding: 24 },
    emptyText: { color: t.colors.textMuted },
  });
