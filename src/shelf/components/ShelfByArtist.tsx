import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FORMAT_LABEL } from '../albumMeta';
import type { ArtistGroup } from '../groupByArtist';
import { layoutAt, lineHeight, rowLayouts, type ScrollableListRef } from '../listLayout';
import { AlbumCover } from './AlbumCover';
import { ArtistAvatar } from './ArtistAvatar';
import { SelectionMark } from './SelectionMark';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const GAP = 12;
const CARD_PADDING = 12;
/** Ramka karty: padding z obu stron + ramka 1 px z obu stron. */
const CARD_FRAME = 2 * CARD_PADDING + 2;
const AVATAR = 56;
const THUMB = 84;
const ARTIST_LINE = 23;
const TITLE_LINE = 22;
const META_LINE = 20;
const LINE_GAP = 2;

interface Props {
  groups: ArtistGroup[];
  onPress: (id: string) => void;
  /** Długie przytrzymanie płyty (tryb zaznaczania wielu). */
  onLongPress?: (id: string) => void;
  /** Zaznaczone płyty (ramka i ✓); w trybie zaznaczania stuknięcie w artystę nic nie robi. */
  selected?: ReadonlySet<string>;
  /** Stuknięcie w zdjęcie lub nazwę artysty (ekran artysty). */
  onArtistPress?: (artist: string) => void;
  ListHeaderComponent?: React.JSX.Element | null;
  /** Ref do przewijania z indeksu A–Z. */
  listRef?: ScrollableListRef;
  /** Dodatkowy odstęp z prawej na pasek indeksu A–Z. */
  rightInset?: number;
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
  onLongPress,
  selected,
  onArtistPress: artistPress,
  ListHeaderComponent,
  emptyText = 'Twoja półka jest pusta',
  listRef,
  rightInset = 0,
}: Props) {
  // W trybie zaznaczania artysta nieaktywny – stuknięcia służą tylko zaznaczaniu płyt.
  const onArtistPress = selected && selected.size > 0 ? undefined : artistPress;
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const bottomPadding = useBottomPadding(12);
  const { fontScale } = useWindowDimensions();
  const [headerHeight, setHeaderHeight] = useState(0);

  // Stałe wysokości kart (karta artysty z miniaturami albo wiersz jednej płyty) – pozycje dla indeksu A–Z.
  const heights = useMemo(() => {
    const line = (base: number) => lineHeight(base, fontScale);
    const multi = CARD_FRAME + Math.max(AVATAR, line(ARTIST_LINE) + LINE_GAP + line(META_LINE)) + GAP + THUMB;
    const single = CARD_FRAME + Math.max(THUMB, 2 * line(TITLE_LINE) + 2 * (LINE_GAP + line(META_LINE)));
    return { multi, single };
  }, [fontScale]);
  const cardHeights = useMemo(
    () => groups.map((g) => (g.items.length > 1 ? heights.multi : heights.single)),
    [groups, heights],
  );
  const layouts = useMemo(
    () =>
      rowLayouts(
        cardHeights.map((h) => h + GAP),
        GAP + headerHeight,
      ),
    [cardHeights, headerHeight],
  );
  const lines = {
    artist: lineHeight(ARTIST_LINE, fontScale),
    title: lineHeight(TITLE_LINE, fontScale),
    meta: lineHeight(META_LINE, fontScale),
  };
  return (
    <FlatList
      ref={(list) => {
        if (listRef) listRef.current = list;
      }}
      getItemLayout={(_, index) => layoutAt(layouts, index)}
      data={groups}
      keyExtractor={(g) => g.items[0].id}
      testID="shelf-list"
      contentContainerStyle={[styles.content, { paddingRight: 12 + rightInset }, bottomPadding]}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        ListHeaderComponent ? (
          <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
            {ListHeaderComponent}
          </View>
        ) : undefined
      }
      ListEmptyComponent={<EmptyState text={emptyText} />}
      renderItem={({ item: group, index }) =>
        group.items.length > 1 ? (
          <View style={[styles.card, { height: cardHeights[index] }]}>
            <Pressable
              style={styles.cardHeader}
              onPress={onArtistPress ? () => onArtistPress(group.artist) : undefined}
              disabled={!onArtistPress}
              accessibilityRole="button"
              accessibilityLabel={`Artysta: ${group.artist}`}
            >
              <ArtistAvatar name={group.artist} imagePath={group.items[0].artistImagePath} size={AVATAR} />
              <View style={styles.texts}>
                <Text style={[styles.artist, { lineHeight: lines.artist }]} numberOfLines={1}>
                  {group.artist}
                </Text>
                <Text style={[styles.meta, { lineHeight: lines.meta }]} numberOfLines={1}>
                  {albumCountLabel(group.items.length)}
                </Text>
              </View>
              {onArtistPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null}
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
              {group.items.map((album) => (
                <Pressable
                  key={album.id}
                  onPress={() => onPress(album.id)}
                  onLongPress={onLongPress ? () => onLongPress(album.id) : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={album.title}
                  accessibilityState={{ selected: selected?.has(album.id) ?? false }}
                >
                  <AlbumCover title={album.title} coverPath={album.coverPath} size={THUMB} />
                  {selected?.has(album.id) ? <SelectionMark size={18} radius={10} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <Pressable
            style={[styles.card, styles.row, { height: cardHeights[index] }]}
            onPress={() => onPress(group.items[0].id)}
            onLongPress={onLongPress ? () => onLongPress(group.items[0].id) : undefined}
            accessibilityRole="button"
            accessibilityLabel={`${group.artist} – ${group.items[0].title}`}
            accessibilityState={{ selected: selected?.has(group.items[0].id) ?? false }}
          >
            <View>
              <AlbumCover title={group.items[0].title} coverPath={group.items[0].coverPath} size={THUMB} />
              {selected?.has(group.items[0].id) ? <SelectionMark size={18} radius={10} /> : null}
            </View>
            <View style={styles.texts}>
              <Text style={[styles.title, { lineHeight: lines.title }]} numberOfLines={2}>
                {group.items[0].title}
              </Text>
              <Text style={[styles.plain, { lineHeight: lines.meta }]} numberOfLines={1}>
                {group.artist}
              </Text>
              <Text style={[styles.meta, { lineHeight: lines.meta }]} numberOfLines={1}>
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
    content: { padding: GAP, flexGrow: 1 },
    header: { paddingBottom: GAP },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: CARD_PADDING,
      gap: GAP,
      marginBottom: GAP,
      overflow: 'hidden',
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    texts: { flex: 1, gap: LINE_GAP },
    artist: { fontSize: 17, fontWeight: '700' },
    title: { fontSize: 16, fontWeight: '700' },
    meta: { color: t.colors.textMuted, fontSize: 14 },
    plain: { fontSize: 14 },
    thumbs: { gap: 8 },
  });
