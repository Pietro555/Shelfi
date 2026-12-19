import { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { albumMetaLine } from '../albumMeta';
import type { ShelfHit } from '../filterShelf';
import { layoutAt, lineHeight, rowLayouts, type ScrollableListRef } from '../listLayout';
import { AlbumCover } from './AlbumCover';
import { SelectionMark } from './SelectionMark';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';
import { useStableCallback } from '@/ui/useStableCallback';

const COVER = 56;
const GAP = 12;
const ROW_GAP = 8;
const TITLE_LINE = 20;
const META_LINE = 18;
const LINE_GAP = 2;

interface Props {
  items: ShelfHit[];
  onPress: (id: string) => void;
  /** Długie przytrzymanie płyty (tryb zaznaczania wielu). */
  onLongPress?: (id: string) => void;
  /** Zaznaczone płyty (ramka i ✓). */
  selected?: ReadonlySet<string>;
  ListFooterComponent?: React.JSX.Element | null;
  ListHeaderComponent?: React.JSX.Element | null;
  /** Ref do przewijania z indeksu A–Z. */
  listRef?: ScrollableListRef;
  /** Dodatkowy odstęp z prawej na pasek indeksu A–Z. */
  rightInset?: number;
  emptyText?: string;
}

/**
 * Kompaktowa lista półki: mała okładka, tytuł i „Artysta · rok · format” w jednym wierszu.
 * Wiersze mają wyliczoną wysokość, więc `getItemLayout` zna pozycję każdej płyty (indeks A–Z).
 */
export function ShelfList({
  items,
  onPress,
  onLongPress,
  selected,
  ListFooterComponent,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
  listRef,
  rightInset = 0,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const { fontScale } = useWindowDimensions();
  const bottomPadding = useBottomPadding(GAP);
  const [headerHeight, setHeaderHeight] = useState(0);
  const press = useStableCallback(onPress);
  const longPress = useStableCallback((id: string) => onLongPress?.(id));

  const lines = useMemo(
    () => ({ title: lineHeight(TITLE_LINE, fontScale), meta: lineHeight(META_LINE, fontScale) }),
    [fontScale],
  );
  const rowHeights = useMemo(
    () =>
      items.map((item) =>
        Math.max(COVER, lines.title + LINE_GAP + lines.meta + (item.matchedTrack ? LINE_GAP + lines.meta : 0)),
      ),
    [items, lines],
  );
  const layouts = useMemo(
    () =>
      rowLayouts(
        rowHeights.map((h) => h + ROW_GAP),
        GAP + headerHeight,
      ),
    [rowHeights, headerHeight],
  );

  return (
    <FlatList
      ref={(list) => {
        if (listRef) listRef.current = list;
      }}
      data={items}
      keyExtractor={(item) => item.id}
      testID="shelf-list"
      contentContainerStyle={[styles.content, { paddingRight: GAP + rightInset }, bottomPadding]}
      getItemLayout={(_, index) => layoutAt(layouts, index)}
      ListEmptyComponent={<EmptyState text={emptyText} />}
      ListHeaderComponent={
        ListHeaderComponent ? (
          <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
            {ListHeaderComponent}
          </View>
        ) : undefined
      }
      ListFooterComponent={ListFooterComponent ?? undefined}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      windowSize={9}
      renderItem={({ item, index }) => (
        <ListRow
          item={item}
          height={rowHeights[index]}
          lines={lines}
          selected={selected?.has(item.id) ?? false}
          onPress={press}
          onLongPress={onLongPress ? longPress : undefined}
          styles={styles}
        />
      )}
    />
  );
}

type Styles = ReturnType<typeof makeStyles>;

const ListRow = memo(function ListRow({
  item,
  height,
  lines,
  selected,
  onPress,
  onLongPress,
  styles,
}: {
  item: ShelfHit;
  height: number;
  lines: { title: number; meta: number };
  selected: boolean;
  onPress: (id: string) => void;
  onLongPress?: (id: string) => void;
  styles: Styles;
}) {
  return (
    <Pressable
      style={[styles.row, { height }]}
      onPress={() => onPress(item.id)}
      onLongPress={onLongPress ? () => onLongPress(item.id) : undefined}
      accessibilityState={{ selected }}
      accessibilityRole="button"
      accessibilityLabel={`${item.artistCredit} – ${item.title}`}
    >
      <View>
        <AlbumCover title={item.title} coverPath={item.coverPath} size={COVER} />
        {selected ? <SelectionMark size={18} radius={10} /> : null}
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { lineHeight: lines.title }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.meta, { lineHeight: lines.meta }]} numberOfLines={1}>
          {albumMetaLine(item)}
        </Text>
        {item.matchedTrack ? (
          <Text style={[styles.track, { lineHeight: lines.meta }]} numberOfLines={1}>
            ♪ {item.matchedTrack}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: GAP, flexGrow: 1 },
    header: { paddingBottom: GAP },
    row: { flexDirection: 'row', alignItems: 'center', gap: GAP, marginBottom: ROW_GAP, overflow: 'hidden' },
    texts: { flex: 1, gap: LINE_GAP },
    title: { fontWeight: '600', fontSize: 15 },
    meta: { color: t.colors.textMuted, fontSize: 13 },
    track: { color: t.colors.accent, fontSize: 13 },
  });
