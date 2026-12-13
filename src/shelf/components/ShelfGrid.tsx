import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { artistYear } from '../albumMeta';
import type { ShelfItem } from '../types';
import { AlbumCover } from './AlbumCover';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const COLUMNS = 2;
const GAP = 12;

interface Props {
  items: ShelfItem[];
  onPress: (id: string) => void;
  ListFooterComponent?: React.JSX.Element | null;
  ListHeaderComponent?: React.JSX.Element | null;
  /** Tekst przy pustej liście (domyślnie pusta półka). */
  emptyText?: string;
}

/** Siatka okładek na półce. */
export function ShelfGrid({
  items,
  onPress,
  ListFooterComponent,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const tile = (width - GAP * (COLUMNS + 1)) / COLUMNS;
  const bottomPadding = useBottomPadding(GAP);

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      numColumns={COLUMNS}
      testID="shelf-list"
      contentContainerStyle={[styles.content, bottomPadding]}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={<EmptyState text={emptyText} />}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={ListFooterComponent ?? undefined}
      renderItem={({ item }) => (
        <Pressable
          style={{ width: tile }}
          onPress={() => onPress(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`${item.artistCredit} – ${item.title}`}
        >
          <AlbumCover title={item.title} coverPath={item.coverPath} size={tile} />
          <View style={styles.caption}>
            <Text style={styles.title} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {artistYear(item)}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: GAP, gap: GAP, flexGrow: 1 },
    row: { gap: GAP },
    caption: { paddingTop: t.space(2), gap: 2 },
    title: { fontWeight: '600', fontSize: 15 },
    artist: { color: t.colors.textMuted, fontSize: 13 },
  });
