import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { ShelfItem } from '../types';
import { AlbumCover } from './AlbumCover';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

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

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      numColumns={COLUMNS}
      contentContainerStyle={styles.content}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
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
              {item.artistCredit}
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
    caption: { paddingTop: 4 },
    title: { fontWeight: '600' },
    artist: { color: t.colors.textMuted },
    empty: { textAlign: 'center', marginTop: 48, fontSize: 16, color: t.colors.textMuted },
  });
