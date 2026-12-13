import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { albumMetaLine } from '../albumMeta';
import type { ShelfItem } from '../types';
import { AlbumCover } from './AlbumCover';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const COVER = 56;
const GAP = 12;

interface Props {
  items: ShelfItem[];
  onPress: (id: string) => void;
  ListFooterComponent?: React.JSX.Element | null;
  ListHeaderComponent?: React.JSX.Element | null;
  emptyText?: string;
}

/** Kompaktowa lista półki: mała okładka, tytuł i „Artysta · rok · format” w jednym wierszu. */
export function ShelfList({
  items,
  onPress,
  ListFooterComponent,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(GAP);

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      testID="shelf-list"
      contentContainerStyle={[styles.content, bottomPadding]}
      ListEmptyComponent={<EmptyState text={emptyText} />}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListFooterComponent={ListFooterComponent ?? undefined}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <Pressable
          style={styles.row}
          onPress={() => onPress(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`${item.artistCredit} – ${item.title}`}
        >
          <AlbumCover title={item.title} coverPath={item.coverPath} size={COVER} />
          <View style={styles.texts}>
            <Text style={styles.title} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {albumMetaLine(item)}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: GAP, gap: t.space(2), flexGrow: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
    texts: { flex: 1, gap: 2 },
    title: { fontWeight: '600', fontSize: 15 },
    meta: { color: t.colors.textMuted, fontSize: 13 },
  });
