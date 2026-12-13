import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FORMAT_LABEL } from '../albumMeta';
import type { ArtistGroup } from '../groupByArtist';
import { AlbumCover } from './AlbumCover';
import { ArtistAvatar } from './ArtistAvatar';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

interface Props {
  groups: ArtistGroup[];
  onPress: (id: string) => void;
  /** Stuknięcie w zdjęcie lub nazwę artysty (ekran artysty). */
  onArtistPress?: (artist: string) => void;
  ListHeaderComponent?: React.JSX.Element | null;
  emptyText?: string;
}

/** „1 płyta”, „3 płyty”, „5 płyt”, „12 płyt”, „22 płyty”. */
export function albumCountLabel(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  if (n === 1) return '1 płyta';
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} płyty`;
  return `${n} płyt`;
}

/** Półka pogrupowana po artyście: karta z miniaturami dla kilku płyt, wiersz dla jednej. */
export function ShelfByArtist({
  groups,
  onPress,
  onArtistPress,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const bottomPadding = useBottomPadding(12);
  return (
    <FlatList
      data={groups}
      keyExtractor={(g) => g.items[0].id}
      testID="shelf-list"
      contentContainerStyle={[styles.content, bottomPadding]}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListEmptyComponent={<EmptyState text={emptyText} />}
      renderItem={({ item: group }) =>
        group.items.length > 1 ? (
          <View style={styles.card}>
            <Pressable
              style={styles.cardHeader}
              onPress={onArtistPress ? () => onArtistPress(group.artist) : undefined}
              disabled={!onArtistPress}
              accessibilityRole="button"
              accessibilityLabel={`Artysta: ${group.artist}`}
            >
              <ArtistAvatar name={group.artist} imagePath={group.items[0].artistImagePath} size={56} />
              <View style={styles.texts}>
                <Text style={styles.artist} numberOfLines={1}>
                  {group.artist}
                </Text>
                <Text style={styles.meta}>{albumCountLabel(group.items.length)}</Text>
              </View>
              {onArtistPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null}
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
              {group.items.map((album) => (
                <Pressable
                  key={album.id}
                  onPress={() => onPress(album.id)}
                  accessibilityRole="button"
                  accessibilityLabel={album.title}
                >
                  <AlbumCover title={album.title} coverPath={album.coverPath} size={84} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <Pressable
            style={[styles.card, styles.row]}
            onPress={() => onPress(group.items[0].id)}
            accessibilityRole="button"
            accessibilityLabel={`${group.artist} – ${group.items[0].title}`}
          >
            <AlbumCover title={group.items[0].title} coverPath={group.items[0].coverPath} size={84} />
            <View style={styles.texts}>
              <Text style={styles.title} numberOfLines={2}>
                {group.items[0].title}
              </Text>
              <Text numberOfLines={1}>{group.artist}</Text>
              <Text style={styles.meta}>
                {[group.items[0].year, FORMAT_LABEL[group.items[0].format]].filter(Boolean).join(' · ')}
              </Text>
            </View>
            {onArtistPress ? (
              <Pressable
                onPress={() => onArtistPress(group.artist)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Artysta: ${group.artist}`}
              >
                <Ionicons name="person-circle-outline" size={28} color={colors.accent} />
              </Pressable>
            ) : null}
          </Pressable>
        )
      }
    />
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 12, gap: 12, flexGrow: 1 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 12,
      gap: 12,
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    texts: { flex: 1, gap: 2 },
    artist: { fontSize: 17, fontWeight: '700' },
    title: { fontSize: 16, fontWeight: '700' },
    meta: { color: t.colors.textMuted },
    thumbs: { gap: 8 },
  });
