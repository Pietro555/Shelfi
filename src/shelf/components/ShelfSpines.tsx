import { memo, useId, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Pattern, Rect, Stop } from 'react-native-svg';

import type { ShelfHit } from '../filterShelf';
import { layoutAt, rowLayouts, type ScrollableListRef } from '../listLayout';
import {
  packShelfRows,
  shadeColor,
  SHELF_BOARD,
  shelfRowHeight,
  SPINE_GAP,
  spineColor,
  spineHeight,
  spineMark,
  spineWidth,
} from '../spines';
import type { AlbumFormat } from '../types';
import { SelectionMark } from './SelectionMark';
import { isSpineColor, spineTextColor } from '@/spineColor/pickColor';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';
import { useStableCallback } from '@/ui/useStableCallback';

const PAD = 12;
/** Odstęp tylnej ścianki nad najwyższym grzbietem, grubość deski i odstęp do następnej deski (razem SHELF_BOARD). */
const WALL_TOP = 10;
const BOARD = 14;
const BOARD_GAP = SHELF_BOARD - WALL_TOP - BOARD;
/** Wcięcie grzbietów od brzegów deski. */
const ROW_INSET = 6;
/** Zawiasy pudełka CD na górze i na dole. */
const HINGE = 9;
/** Grzbiet jest wąski, więc napis rośnie z ustawieniem systemu tylko trochę. */
const MAX_FONT_SCALE = 1.3;
/** Plastik pudełka CD (krawędzie i zawiasy). */
const PLASTIC = '#14181E';
const PLASTIC_LIGHT = '#2A2F37';

interface Props {
  items: ShelfHit[];
  onPress: (id: string) => void;
  /** Długie przytrzymanie płyty (tryb zaznaczania wielu). */
  onLongPress?: (id: string) => void;
  /** Zaznaczone płyty (grzbiet wysunięty, ramka i ✓). */
  selected?: ReadonlySet<string>;
  ListFooterComponent?: React.JSX.Element | null;
  ListHeaderComponent?: React.JSX.Element | null;
  /** Ref do przewijania z indeksu A–Z (wiersz = jedna deska). */
  listRef?: ScrollableListRef;
  /** Dodatkowy odstęp z prawej na pasek indeksu A–Z. */
  rightInset?: number;
  emptyText?: string;
}

/** Płyty ułożone na deskach przy danej szerokości ekranu i pasku A–Z (także dla indeksu na ekranie półki). */
export function spineRowsFor<T extends { format: AlbumFormat }>(
  items: T[],
  windowWidth: number,
  rightInset: number,
): T[][] {
  return packShelfRows(items, windowWidth - 2 * PAD - rightInset - 2 * ROW_INSET);
}

/**
 * Półka z grzbietami: płyty stoją na drewnianych deskach jak na regale. CD jako plastikowe pudełko z zawiasami,
 * winyl jako cieńsza kartonowa okładka. Lista desek (nie płyt) o wyliczonej wysokości, więc `getItemLayout`
 * zna pozycję każdej deski bez mierzenia; grzbiety to rysunek wektorowy i tekst (bez obrazków);
 * kolor grzbietu policzony wcześniej z okładki (`spine_color`), bez okładki – z palety wg artysty.
 */
export function ShelfSpines({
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
  const { dark } = useTheme();
  const { width } = useWindowDimensions();
  const bottomPadding = useBottomPadding(PAD);
  const [headerHeight, setHeaderHeight] = useState(0);
  // Stałe funkcje: deski w `memo` rysują się od nowa tylko przy zmianie płyt albo zaznaczenia.
  const press = useStableCallback(onPress);
  const longPress = useStableCallback((id: string) => onLongPress?.(id));

  const rows = useMemo(() => spineRowsFor(items, width, rightInset), [items, width, rightInset]);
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
        <Shelf
          row={row}
          height={layouts[index]?.length ?? shelfRowHeight(row)}
          onPress={press}
          onLongPress={onLongPress ? longPress : undefined}
          selected={selected}
          styles={styles}
          dark={dark}
        />
      )}
    />
  );
}

type Styles = ReturnType<typeof makeStyles>;

const Shelf = memo(function Shelf({
  row,
  height,
  onPress,
  onLongPress,
  selected,
  styles,
  dark,
}: {
  row: ShelfHit[];
  height: number;
  onPress: (id: string) => void;
  onLongPress?: (id: string) => void;
  selected?: ReadonlySet<string>;
  styles: Styles;
  dark: boolean;
}) {
  return (
    <View style={{ height }}>
      <View style={styles.wall}>
        <WallShade dark={dark} />
        <View style={styles.spines}>
          {row.map((item) => (
            <Spine
              key={item.id}
              item={item}
              onPress={onPress}
              onLongPress={onLongPress}
              selected={selected?.has(item.id) ?? false}
              styles={styles}
            />
          ))}
        </View>
      </View>
      <Board dark={dark} />
    </View>
  );
});

const WALL_LIGHT = '#E6E0D7';
const WALL_DARK = '#1F232A';

/** Cień, który grzbiety rzucają na tylną ściankę tuż nad deską. */
function WallShade({ dark }: { dark: boolean }) {
  const id = useId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.03 : 0.35} />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.85" stopColor="#000000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.35 : 0.18} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id}w)`} />
    </Svg>
  );
}

/** Drewniana deska: przód z gradientem i delikatnymi słojami. */
function Board({ dark }: { dark: boolean }) {
  const id = useId();
  const wood = dark ? ['#7A6550', '#5B4A39', '#3F3327'] : ['#C9AE86', '#B39672', '#8D7253'];
  return (
    <View style={styles.board}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={wood[0]} />
            <Stop offset="0.6" stopColor={wood[1]} />
            <Stop offset="1" stopColor={wood[2]} />
          </LinearGradient>
          <Pattern id={`${id}g`} width="23" height={BOARD} patternUnits="userSpaceOnUse">
            <Rect x="0" width="7" height={BOARD} fill="#000000" fillOpacity="0.05" />
            <Rect x="7" width="12" height={BOARD} fill="#FFFFFF" fillOpacity="0.05" />
            <Rect x="19" width="4" height={BOARD} fill="#000000" fillOpacity="0.04" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" rx="2" fill={`url(#${id}b)`} />
        <Rect width="100%" height="100%" rx="2" fill={`url(#${id}g)`} />
        <Rect width="100%" height="1" fill="#FFFFFF" fillOpacity="0.35" />
      </Svg>
    </View>
  );
}

/** Pudełko CD: czarne plastikowe krawędzie i zawiasy, wkładka w kolorze grzbietu, pionowy odblask. */
function CdCase({ color, width, height }: { color: string; width: number; height: number }) {
  const id = useId();
  const rim = 3 / width;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      <Defs>
        <LinearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={PLASTIC} />
          <Stop offset={rim} stopColor={PLASTIC} />
          <Stop offset={rim} stopColor={shadeColor(color, -0.15)} />
          <Stop offset={rim + 0.03} stopColor={color} />
          <Stop offset="0.45" stopColor={shadeColor(color, 0.12)} />
          <Stop offset="0.7" stopColor={color} />
          <Stop offset={1 - rim - 0.03} stopColor={shadeColor(color, -0.25)} />
          <Stop offset={1 - rim} stopColor={PLASTIC} />
          <Stop offset="1" stopColor={PLASTIC} />
        </LinearGradient>
        <LinearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={PLASTIC_LIGHT} />
          <Stop offset="1" stopColor={PLASTIC} />
        </LinearGradient>
        <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={PLASTIC} />
          <Stop offset="1" stopColor={PLASTIC_LIGHT} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} rx="1.5" fill={`url(#${id}c)`} />
      <Rect x="5" y="2" width="3" height={height - 4} fill={`url(#${id}h)`} />
      <Rect width={width} height={HINGE} fill={`url(#${id}t)`} />
      <Rect y={HINGE} width={width} height="1" fill="#FFFFFF" fillOpacity="0.25" />
      <Rect y={height - HINGE} width={width} height={HINGE} fill={`url(#${id}b)`} />
      <Rect y={height - HINGE - 1} width={width} height="1" fill="#FFFFFF" fillOpacity="0.25" />
    </Svg>
  );
}

/** Kartonowa okładka winyla: matowy gradient, faktura w poziome prążki, jaśniejsza górna krawędź. */
function VinylSleeve({ color, width, height }: { color: string; width: number; height: number }) {
  const id = useId();
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      <Defs>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={shadeColor(color, -0.35)} />
          <Stop offset="0.1" stopColor={shadeColor(color, 0.05)} />
          <Stop offset="0.4" stopColor={shadeColor(color, 0.18)} />
          <Stop offset="0.75" stopColor={color} />
          <Stop offset="1" stopColor={shadeColor(color, -0.4)} />
        </LinearGradient>
        <Pattern id={`${id}p`} width={width} height="3" patternUnits="userSpaceOnUse">
          <Line x1="0" y1="0.5" x2={width} y2="0.5" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
        </Pattern>
      </Defs>
      <Rect width={width} height={height} rx="1" fill={`url(#${id}s)`} />
      <Rect width={width} height={height} fill={`url(#${id}p)`} />
      <Rect width={width} height="2" fill="#FFFFFF" fillOpacity="0.18" />
      <Rect y={height - 2} width={width} height="2" fill="#000000" fillOpacity="0.25" />
    </Svg>
  );
}

function Spine({
  item,
  onPress,
  onLongPress,
  selected,
  styles,
}: {
  item: ShelfHit;
  onPress: (id: string) => void;
  onLongPress?: (id: string) => void;
  selected: boolean;
  styles: Styles;
}) {
  const height = spineHeight(item.format);
  const width = spineWidth(item.format);
  // Kolor z okładki, a bez niej (albo zanim się policzy) – z palety wg artysty.
  const color = isSpineColor(item.spineColor) ? item.spineColor : spineColor(item.artistCredit);
  const ink = spineTextColor(color);
  const inkStyle = { color: ink };
  const vinyl = item.format === 'VINYL';
  const mark = spineMark(item.format);
  // Napis między zawiasami (CD) albo krawędziami okładki (winyl), nad skrótem formatu.
  const top = vinyl ? 8 : HINGE + 5;
  const textLength = height - top - (vinyl ? 28 : HINGE + 28);
  return (
    <Pressable
      style={[styles.spine, { width, height }, selected && styles.spineSelected]}
      onPress={() => onPress(item.id)}
      onLongPress={onLongPress ? () => onLongPress(item.id) : undefined}
      accessibilityState={{ selected }}
      accessibilityRole="button"
      accessibilityLabel={`${item.artistCredit} – ${item.title}`}
    >
      {vinyl ? (
        <VinylSleeve color={color} width={width} height={height} />
      ) : (
        <CdCase color={color} width={width} height={height} />
      )}
      {/* Napis obrócony o 90° wokół własnego środka: pudełko tekstu ma wymiary odwrócone względem grzbietu. */}
      <View
        style={[
          styles.label,
          {
            width: textLength,
            height: width,
            left: (width - textLength) / 2,
            top: top + (textLength - width) / 2,
          },
        ]}
      >
        <Text
          style={[styles.text, inkStyle, vinyl && styles.textSmall]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {vinyl ? (
            <>
              <Text style={[styles.artist, inkStyle]}>{item.artistCredit}</Text> · {item.title}
            </>
          ) : (
            <>
              <Text style={[styles.artistCaps, inkStyle]}>{item.artistCredit.toUpperCase()}</Text>
              {'  '}
              {item.title}
            </>
          )}
        </Text>
      </View>
      {mark ? (
        <Text
          style={[styles.mark, inkStyle, { bottom: vinyl ? 6 : HINGE + 3 }, vinyl && styles.markSmall]}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {mark}
        </Text>
      ) : null}
      {selected ? <SelectionMark size={Math.min(16, width - 6)} radius={2} center /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  board: {
    height: BOARD,
    marginBottom: BOARD_GAP,
    borderRadius: 2,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 4 },
  },
});

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { paddingTop: PAD, paddingLeft: PAD, flexGrow: 1 },
    header: { paddingBottom: PAD },
    wall: {
      flex: 1,
      paddingTop: WALL_TOP,
      borderTopLeftRadius: 4,
      borderTopRightRadius: 4,
      overflow: 'hidden',
      backgroundColor: t.dark ? WALL_DARK : WALL_LIGHT,
    },
    spines: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: SPINE_GAP,
      paddingHorizontal: ROW_INSET,
    },
    spine: { overflow: 'hidden' },
    /** Zaznaczony grzbiet wysunięty lekko w górę, jak wyciągany z półki. */
    spineSelected: { transform: [{ translateY: -6 }] },
    label: {
      position: 'absolute',
      justifyContent: 'center',
      transform: [{ rotate: '90deg' }],
    },
    text: { fontSize: 10.5, opacity: 0.95 },
    textSmall: { fontSize: 9.5 },
    artist: { fontWeight: '700' },
    artistCaps: { fontWeight: '700', letterSpacing: 0.6 },
    mark: {
      position: 'absolute',
      left: 0,
      right: 0,
      textAlign: 'center',
      opacity: 0.8,
      fontSize: 8,
      fontWeight: '700',
    },
    markSmall: { fontSize: 7 },
  });
