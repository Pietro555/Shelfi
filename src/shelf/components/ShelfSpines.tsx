import { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { ShelfHit } from '../filterShelf';
import { layoutAt, rowLayouts, type ScrollableListRef } from '../listLayout';
import {
  SHELF_BOARD,
  shelfRowHeight,
  shelfRows,
  SPINE_GAP,
  SPINE_WIDTH,
  spineColor,
  spineHeight,
  spineMark,
  spinesPerShelf,
} from '../spines';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const PAD = 12;
const BOARD = 10;
/** Miejsce na skrót formatu na dole grzbietu. */
const MARK_AREA = 20;
/** Grzbiet jest wąski, więc napis rośnie z ustawieniem systemu tylko trochę. */
const MAX_FONT_SCALE = 1.3;

interface Props {
  items: ShelfHit[];
  onPress: (id: string) => void;
  ListFooterComponent?: React.JSX.Element | null;
  ListHeaderComponent?: React.JSX.Element | null;
  /** Ref do przewijania z indeksu A–Z (wiersz = jedna deska). */
  listRef?: ScrollableListRef;
  /** Dodatkowy odstęp z prawej na pasek indeksu A–Z. */
  rightInset?: number;
  emptyText?: string;
}

/** Ile grzbietów mieści jedna deska przy danej szerokości ekranu i pasku A–Z (dla indeksu na ekranie półki). */
export function spinesPerShelfFor(windowWidth: number, rightInset: number): number {
  return spinesPerShelf(windowWidth - 2 * PAD - rightInset);
}

/**
 * Półka z grzbietami: płyty stoją na deskach jak na regale. Lista desek (nie płyt) o wyliczonej wysokości,
 * więc `getItemLayout` zna pozycję każdej deski bez mierzenia, a grzbiety to sam kolor i tekst (bez obrazków).
 */
export function ShelfSpines({
  items,
  onPress,
  ListFooterComponent,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
  listRef,
  rightInset = 0,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const bottomPadding = useBottomPadding(PAD);
  const [headerHeight, setHeaderHeight] = useState(0);

  const perShelf = spinesPerShelfFor(width, rightInset);
  const rows = useMemo(() => shelfRows(items, perShelf), [items, perShelf]);
  const layouts = useMemo(() => rowLayouts(rows.map(shelfRowHeight), PAD + headerHeight), [rows, headerHeight]);

  return (
    <FlatList
      ref={(list) => {
        if (listRef) listRef.current = list;
      }}
      data={rows}
      keyExtractor={(row) => row[0].id}
      testID="shelf-list"
      contentContainerStyle={[styles.content, { paddingRight: PAD + rightInset }, bottomPadding]}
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
      initialNumToRender={4}
      windowSize={7}
      renderItem={({ item: row, index }) => (
        <Shelf row={row} height={layouts[index]?.length ?? shelfRowHeight(row)} onPress={onPress} styles={styles} />
      )}
    />
  );
}

type Styles = ReturnType<typeof makeStyles>;

const Shelf = memo(function Shelf({
  row,
  height,
  onPress,
  styles,
}: {
  row: ShelfHit[];
  height: number;
  onPress: (id: string) => void;
  styles: Styles;
}) {
  return (
    <View style={{ height }}>
      <View style={styles.spines}>
        {row.map((item) => (
          <Spine key={item.id} item={item} onPress={onPress} styles={styles} />
        ))}
      </View>
      <View style={styles.board} />
    </View>
  );
});

function Spine({ item, onPress, styles }: { item: ShelfHit; onPress: (id: string) => void; styles: Styles }) {
  const height = spineHeight(item.format);
  const textLength = height - MARK_AREA - 8;
  const mark = spineMark(item.format);
  return (
    <Pressable
      style={[styles.spine, { height, backgroundColor: spineColor(item.artistCredit) }]}
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`${item.artistCredit} – ${item.title}`}
    >
      <View style={styles.shade} />
      {/* Napis obrócony o 90° wokół własnego środka: pudełko tekstu ma wymiary odwrócone względem grzbietu. */}
      <View
        style={[
          styles.label,
          {
            width: textLength,
            left: (SPINE_WIDTH - textLength) / 2,
            top: 8 + (textLength - SPINE_WIDTH) / 2,
          },
        ]}
      >
        <Text style={styles.text} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          <Text style={styles.artist}>{item.artistCredit}</Text> · {item.title}
        </Text>
      </View>
      {mark ? (
        <Text style={styles.mark} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {mark}
        </Text>
      ) : null}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { paddingTop: PAD, paddingLeft: PAD, flexGrow: 1 },
    header: { paddingBottom: PAD },
    spines: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: SPINE_GAP,
      paddingHorizontal: 4,
    },
    board: {
      height: BOARD,
      marginBottom: SHELF_BOARD - BOARD,
      borderRadius: 2,
      backgroundColor: t.dark ? '#6B5A45' : '#B9A07E',
      elevation: 3,
      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 3 },
    },
    spine: {
      width: SPINE_WIDTH,
      borderTopLeftRadius: 2,
      borderTopRightRadius: 2,
      overflow: 'hidden',
    },
    // Lekki cień z prawej: grzbiet wygląda na wypukły.
    shade: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      width: 4,
      backgroundColor: 'rgba(0,0,0,0.22)',
    },
    label: {
      position: 'absolute',
      height: SPINE_WIDTH,
      justifyContent: 'center',
      transform: [{ rotate: '90deg' }],
    },
    text: { color: '#FFFFFF', fontSize: 12 },
    artist: { color: '#FFFFFF', fontWeight: '700' },
    mark: {
      position: 'absolute',
      bottom: 4,
      left: 0,
      right: 0,
      textAlign: 'center',
      color: 'rgba(255,255,255,0.85)',
      fontSize: 9,
      fontWeight: '700',
    },
  });
