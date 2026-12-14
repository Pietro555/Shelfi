import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { alphaIndexKeys, letterTargets } from '@/shelf/alphaIndex';
import { ALPHA_INDEX_INSET, AlphaIndexBar } from '@/shelf/components/AlphaIndexBar';
import { ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import { ShelfList } from '@/shelf/components/ShelfList';
import { ShelfSpines, spineRowsFor } from '@/shelf/components/ShelfSpines';
import type { ScrollableListRef } from '@/shelf/listLayout';
import { ShelfSearch, ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import { rowIndexes } from '@/shelf/spines';
import { useShelfDensity } from '@/shelf/density';
import {
  activeFilterCount,
  decadeOptions,
  DEFAULT_FILTER,
  filterShelf,
  genreOptions,
  type ShelfFilter,
} from '@/shelf/filterShelf';
import { groupByArtist } from '@/shelf/groupByArtist';
import { listShelf } from '@/shelf/repository';
import { seedSampleData } from '@/shelf/sampleData';
import { useShelfStyle } from '@/shelf/shelfStyle';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { HeaderIcon } from '@/ui/HeaderIcon';
import { Text } from '@/ui/Text';
import { useAvailableUpdate } from '@/update/updateState';

/** Indeks A–Z pojawia się dopiero przy dłuższej liście – przy kilku płytach tylko by przeszkadzał. */
const ALPHA_INDEX_MIN_ITEMS = 12;

export default function ShelfScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [filter, setFilter] = useState<ShelfFilter>(DEFAULT_FILTER);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [density, setDensity] = useShelfDensity();
  const [shelfStyle] = useShelfStyle();
  const spines = shelfStyle === 'spines' && filter.view === 'grid';
  const { width } = useWindowDimensions();
  const update = useAvailableUpdate();
  const visible = useMemo(() => filterShelf(items, filter), [items, filter]);
  const groups = useMemo(() => (filter.view === 'artists' ? groupByArtist(visible) : []), [visible, filter.view]);
  const genres = useMemo(() => genreOptions(items), [items]);
  const decades = useMemo(() => decadeOptions(items), [items]);

  // Indeks A–Z: siatka ma 2 kolumny, a półka z grzbietami kilka płyt na desce, więc cel to numer wiersza.
  // Pasek indeksu zabiera miejsce z prawej, więc grzbiety na desce liczone są już z nim.
  const alphaKeys = useMemo(
    () => alphaIndexKeys(filter.view, filter.sort, visible, groups),
    [filter.view, filter.sort, visible, groups],
  );
  const showAlpha = alphaKeys !== null && alphaKeys.length >= ALPHA_INDEX_MIN_ITEMS;
  const rightInset = showAlpha ? ALPHA_INDEX_INSET : 0;
  // Grzbiety mają różną szerokość (CD, winyl), więc dla półki numer deski każdej płyty.
  const columns = useMemo(
    () =>
      spines
        ? rowIndexes(spineRowsFor(visible, width, rightInset))
        : filter.view === 'grid' && density === 'normal'
          ? 2
          : 1,
    [spines, visible, width, rightInset, filter.view, density],
  );
  const alphaTargets = useMemo(
    () => (showAlpha && alphaKeys ? letterTargets(alphaKeys, columns) : null),
    [showAlpha, alphaKeys, columns],
  );
  const available = useMemo(() => new Set(alphaTargets?.keys()), [alphaTargets]);
  const listRef = useRef(null) as ScrollableListRef;
  const scrollToLetter = (letter: string) => {
    const index = alphaTargets?.get(letter);
    if (index !== undefined) listRef.current?.scrollToIndex({ index, animated: false });
  };

  const refresh = useCallback(() => setItems(listShelf(db)), [db]);
  useFocusEffect(refresh);

  // Przykładowe płyty tylko w eksporcie do zrzutów ekranu (EXPO_PUBLIC_SAMPLE_DATA=1), nigdy dla użytkownika.
  const footer =
    process.env.EXPO_PUBLIC_SAMPLE_DATA === '1' ? (
      <Pressable
        style={styles.devButton}
        accessibilityRole="button"
        onPress={() => {
          seedSampleData(db);
          refresh();
        }}
      >
        <Text style={styles.devButtonText}>Dodaj przykładowe płyty</Text>
      </Pressable>
    ) : null;

  const toolbar =
    items.length > 0 ? (
      <ShelfToolbar
        value={filter}
        onChange={setFilter}
        count={visible.length}
        expanded={filtersOpen}
        onToggleExpanded={() => setFiltersOpen((open) => !open)}
        genres={genres}
        decades={decades}
        gridLabel={shelfStyle === 'spines' ? 'Półka' : 'Siatka'}
      />
    ) : null;
  // Wyniki tylko z tolerancją literówek (dokładnych brak) – mówimy o tym nad listą.
  const header =
    toolbar && visible[0]?.similar ? (
      <View>
        {toolbar}
        <Text style={styles.similarHint}>Brak dokładnych wyników – pokazuję podobne</Text>
      </View>
    ) : (
      toolbar
    );
  const emptyText =
    items.length === 0
      ? 'Twoja półka jest pusta'
      : activeFilterCount(filter) > 0
        ? 'Nic nie pasuje do wyszukiwania i filtrów'
        : 'Nic nie pasuje do wyszukiwania';
  const openAlbum = (id: string) => router.push({ pathname: '/album/[id]', params: { id } });

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerIcons}>
              <HeaderIcon icon="dice-outline" label="Losuj płytę" onPress={() => router.push('/random')} />
              {filter.view === 'artists' || spines ? null : density === 'compact' ? (
                <HeaderIcon icon="grid-outline" label="Widok normalny" onPress={() => setDensity('normal')} />
              ) : (
                <HeaderIcon icon="list-outline" label="Widok kompaktowy" onPress={() => setDensity('compact')} />
              )}
              <HeaderIcon icon="scan-outline" label="Skanuj" onPress={() => router.push('/add/scan')} />
              <HeaderIcon icon="add" label="Dodaj" onPress={() => router.push('/add')} />
              <HeaderIcon
                icon="settings-outline"
                label="Ustawienia"
                badge={update !== null}
                onPress={() => router.push('/settings')}
              />
            </View>
          ),
        }}
      />
      {items.length > 0 ? (
        <ShelfSearch query={filter.query} onChange={(query) => setFilter({ ...filter, query })} />
      ) : null}
      <View style={styles.listArea}>
        {filter.view === 'artists' ? (
          <ShelfByArtist
            groups={groups}
            onPress={openAlbum}
            onArtistPress={(name) => router.push({ pathname: '/artist/[name]', params: { name } })}
            ListHeaderComponent={header}
            emptyText={emptyText}
            listRef={listRef}
            rightInset={rightInset}
          />
        ) : spines ? (
          <ShelfSpines
            items={visible}
            ListHeaderComponent={header}
            emptyText={emptyText}
            onPress={openAlbum}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        ) : density === 'compact' ? (
          <ShelfList
            items={visible}
            ListHeaderComponent={header}
            emptyText={emptyText}
            onPress={openAlbum}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        ) : (
          <ShelfGrid
            items={visible}
            ListHeaderComponent={header}
            emptyText={emptyText}
            onPress={openAlbum}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        )}
        {alphaTargets ? <AlphaIndexBar available={available} onSelect={scrollToLetter} /> : null}
      </View>
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    headerIcons: { flexDirection: 'row', gap: 4 },
    listArea: { flex: 1 },
    devButton: {
      marginTop: 24,
      padding: 12,
      borderRadius: t.radius.m,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderStyle: 'dashed',
      alignItems: 'center',
    },
    devButtonText: { color: t.colors.textMuted },
    similarHint: { marginTop: 8, color: t.colors.textMuted, fontSize: 13 },
  });
