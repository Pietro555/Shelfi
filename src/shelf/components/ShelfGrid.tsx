import { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { artistYear } from '../albumMeta';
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

const COLUMNS = 2;
const GAP = 12;
const CAPTION_TOP = 8;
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
  /** Ref do przewijania z indeksu A–Z (wiersz = 2 płyty). */
  listRef?: ScrollableListRef;
  /** Dodatkowy odstęp z prawej na pasek indeksu A–Z. */
  rightInset?: number;
  /** Tekst przy pustej liście (domyślnie pusta półka). */
  emptyText?: string;
}

/**
 * Siatka okładek na półce. Wiersze mają wyliczoną wysokość (okładka + podpis, + linia utworu przy
 * wyszukiwaniu po utworze), więc `getItemLayout` zna pozycję każdego wiersza bez renderowania.
 */
export function ShelfGrid({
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
  const { width, fontScale } = useWindowDimensions();
  const tile = (width - GAP * (COLUMNS + 1) - rightInset) / COLUMNS;
  const bottomPadding = useBottomPadding(GAP);
  const [headerHeight, setHeaderHeight] = useState(0);
  // Stałe funkcje: kafelki w `memo` rysują się od nowa tylko, gdy zmieni się ich płyta albo zaznaczenie.
  const press = useStableCallback(onPress);
  const longPress = useStableCallback((id: string) => onLongPress?.(id));

  const lines = useMemo(
    () => ({ title: lineHeight(TITLE_LINE, fontScale), meta: lineHeight(META_LINE, fontScale) }),
    [fontScale],
  );
  // Wysokość płyty w każdym wierszu: obie płyty wiersza równe, linia utworu, jeśli któraś jej potrzebuje.
  const itemHeights = useMemo(() => {
    const heights: number[] = [];
    for (let i = 0; i < items.length; i += COLUMNS) {
      const track = items.slice(i, i + COLUMNS).some((item) => item.matchedTrack);
      heights.push(tile + CAPTION_TOP + lines.title + LINE_GAP + lines.meta + (track ? LINE_GAP + lines.meta : 0));
    }
    return heights;
  }, [items, tile, lines]);
  const layouts = useMemo(
    () =>
      rowLayouts(
        itemHeights.map((h) => h + GAP),
        GAP + headerHeight,
      ),
    [itemHeights, headerHeight],
  );

  return (
    <FlatList
      ref={(list) => {
        if (listRef) listRef.current = list;
      }}
      data={items}
      keyExtractor={(item) => item.id}
      numColumns={COLUMNS}
      testID="shelf-list"
      contentContainerStyle={[styles.content, { paddingRight: GAP + rightInset }, bottomPadding]}
      columnWrapperStyle={styles.row}
      getItemLayout={(_, index) => layoutAt(layouts, index)}
      ListEmptyComponent={<EmptyState text={emptyText} />}
      ListHeaderComponent={
        ListHeaderComponent ? (
          <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
            {ListHeaderComponent}
          </View>
        ) : undefined
      }
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={ListFooterComponent ?? undefined}
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={9}
      renderItem={({ item, index }) => (
        <GridTile
          item={item}
          width={tile}
          height={itemHeights[Math.floor(index / COLUMNS)]}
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

const GridTile = memo(function GridTile({
  item,
  width,
  height,
  lines,
  selected,
  onPress,
  onLongPress,
  styles,
}: {
  item: ShelfHit;
  width: number;
  height: number;
  lines: { title: number; meta: number };
  selected: boolean;
  onPress: (id: string) => void;
  onLongPress?: (id: string) => void;
  styles: Styles;
}) {
  return (
    <Pressable
      style={[styles.item, { width, height }]}
      onPress={() => onPress(item.id)}
      onLongPress={onLongPress ? () => onLongPress(item.id) : undefined}
      accessibilityState={{ selected }}
      accessibilityRole="button"
      accessibilityLabel={`${item.artistCredit} – ${item.title}`}
    >
      <View>
        <AlbumCover title={item.title} coverPath={item.coverPath} size={width} />
        {selected ? <SelectionMark radius={10} /> : null}
      </View>
      <View style={styles.caption}>
        <Text style={[styles.title, { lineHeight: lines.title }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.artist, { lineHeight: lines.meta }]} numberOfLines={1}>
          {artistYear(item)}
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
    row: { gap: GAP, marginBottom: GAP },
    item: { overflow: 'hidden' },
    caption: { paddingTop: CAPTION_TOP, gap: LINE_GAP },
    title: { fontWeight: '600', fontSize: 15 },
    artist: { color: t.colors.textMuted, fontSize: 13 },
    track: { color: t.colors.accent, fontSize: 13 },
  });
