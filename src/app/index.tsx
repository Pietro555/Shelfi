import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AutoBackupErrorBanner } from '@/autoBackup/AutoBackupErrorBanner';
import { useDb } from '@/db/DbProvider';
import { alphaIndexKeys, letterTargets } from '@/shelf/alphaIndex';
import { ALPHA_INDEX_INSET, AlphaIndexBar } from '@/shelf/components/AlphaIndexBar';
import { FORMAT_LABEL } from '@/shelf/albumMeta';
import { changeAlbumsGenres, type GenreChange, setAlbumsFormat } from '@/shelf/bulkEdit';
import { albumCountLabel, ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { ShelfMoveBar, ShelfSelectionBar } from '@/shelf/components/ShelfSelectionBar';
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
  warmUpSearch,
} from '@/shelf/filterShelf';
import { groupByArtist } from '@/shelf/groupByArtist';
import { deleteWithUndo, useDeleteUndone } from '@/shelf/pendingDelete';
import { seedSampleData } from '@/shelf/sampleData';
import { moveAlbums } from '@/shelf/shelfOrder';
import { loadShelfSort, saveShelfSort } from '@/shelf/shelfSort';
import { useShelfStyle } from '@/shelf/shelfStyle';
import type { AlbumFormat } from '@/shelf/types';
import { useSelection } from '@/shelf/useSelection';
import { useShelfItems } from '@/shelf/useShelfItems';
import { defaultKvStore } from '@/settings/kvStore';
import { useSpineColorFill } from '@/spineColor/useSpineColorFill';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { HeaderIcon } from '@/ui/HeaderIcon';
import { Text } from '@/ui/Text';
import { useStableCallback } from '@/ui/useStableCallback';
import { useAvailableUpdate } from '@/update/updateState';

/** Indeks A–Z pojawia się dopiero przy dłuższej liście – przy kilku płytach tylko by przeszkadzał. */
const ALPHA_INDEX_MIN_ITEMS = 12;
/** Teksty do szukania przygotowujemy chwilę po wczytaniu półki, gdy ekran jest już narysowany. */
const WARM_UP_DELAY_MS = 500;
/** Komunikat po akcji grupowej znika sam po tym czasie. */
const BULK_MESSAGE_MS = 5000;

export default function ShelfScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const [items, refresh] = useShelfItems(db);
  useDeleteUndone(refresh);
  const [kv] = useState(defaultKvStore);
  const [filter, setFilterState] = useState<ShelfFilter>(() => {
    try {
      return kv ? { ...DEFAULT_FILTER, sort: loadShelfSort(kv) } : DEFAULT_FILTER;
    } catch {
      return DEFAULT_FILTER;
    }
  });
  // Sortowanie zapamiętane (np. „Moja kolejność” po ponownym otwarciu), reszta filtrów tylko na tę sesję.
  const setFilter = (next: ShelfFilter) => {
    if (next.sort !== filter.sort && kv) {
      try {
        saveShelfSort(kv, next.sort);
      } catch {
        // zapis się nie udał – wybór działa do końca sesji
      }
    }
    setFilterState(next);
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [density, setDensity] = useShelfDensity();
  const [shelfStyle] = useShelfStyle();
  // Lista rysowana według filtrów z opóźnieniem: przy dużej kolekcji pole wyszukiwania i przyciski reagują od razu,
  // a filtrowanie i lista dochodzą za nimi (React może przerwać to rysowanie, gdy przyjdzie kolejna litera).
  const shown = useDeferredValue(filter);
  const spines = shelfStyle === 'spines' && shown.view === 'grid';
  useSpineColorFill(db, shelfStyle === 'spines', items);
  const { width } = useWindowDimensions();
  const update = useAvailableUpdate();
  const visible = useMemo(() => filterShelf(items, shown), [items, shown]);
  useEffect(() => {
    const timer = setTimeout(() => warmUpSearch(items), WARM_UP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [items]);
  const groups = useMemo(() => (shown.view === 'artists' ? groupByArtist(visible, shown.sort) : []), [visible, shown.view, shown.sort]);
  const genres = useMemo(() => genreOptions(items), [items]);
  const decades = useMemo(() => decadeOptions(items), [items]);

  // Zaznaczanie wielu płyt: długie przytrzymanie włącza tryb, akcje z paska na dole.
  const itemIds = useMemo(() => items.map((item) => item.id), [items]);
  const selection = useSelection(itemIds);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!bulkMessage) return;
    const timer = setTimeout(() => setBulkMessage(null), BULK_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [bulkMessage]);
  const selectedIds = () => [...selection.selected];
  const selectedGenres = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (!selection.selected.has(item.id)) continue;
      for (const genre of item.genres ?? []) {
        if (!seen.has(genre.toLocaleLowerCase())) seen.set(genre.toLocaleLowerCase(), genre);
      }
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pl'));
  }, [items, selection.selected]);
  const startSelection = (id: string) => {
    setBulkMessage(null);
    setMoving(false);
    selection.start(id);
  };
  // Przesuwanie zaznaczonych płyt: następne stuknięcie wskazuje miejsce na półce.
  const [moveRequested, setMoving] = useState(false);
  const { active: selecting, clear: clearSelection } = selection;
  const moving = moveRequested && selecting;
  // „Wstecz” Androida: najpierw kończy przesuwanie, potem zaznaczanie, zamiast zamykać aplikację.
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (moving) setMoving(false);
        else clearSelection();
        return true;
      });
      return () => sub.remove();
    }, [selecting, moving, clearSelection]),
  );
  const startMove = () => {
    // Przesuwanie ma sens tylko we własnej kolejności – przełączamy na nią, żeby było widać efekt.
    if (filter.sort !== 'manual') setFilter({ ...filter, sort: 'manual' });
    setMoving(true);
  };
  const moveBefore = (beforeId: string | null) => {
    const moved = moveAlbums(db, selectedIds(), beforeId);
    refresh();
    selection.clear();
    setBulkMessage(`Przesunięto: ${albumCountLabel(moved)}`);
  };
  const changeFormat = (format: AlbumFormat) => {
    const changed = setAlbumsFormat(db, selectedIds(), format);
    refresh();
    selection.clear();
    setBulkMessage(
      changed === 0
        ? `Zaznaczone płyty mają już format ${FORMAT_LABEL[format]}`
        : `Zmieniono format na ${FORMAT_LABEL[format]}: ${albumCountLabel(changed)}`,
    );
  };
  const changeGenres = (change: GenreChange) => {
    const { changed, full } = changeAlbumsGenres(db, selectedIds(), change);
    refresh();
    selection.clear();
    const skipped = full > 0 ? `, pominięte (mają już 3 gatunki): ${albumCountLabel(full)}` : '';
    setBulkMessage(
      changed === 0 ? `Gatunki bez zmian${skipped}` : `Zmieniono gatunki: ${albumCountLabel(changed)}${skipped}`,
    );
  };
  const confirmDelete = () => {
    const ids = selectedIds();
    Alert.alert(`Usunąć ${albumCountLabel(ids.length)} z półki?`, 'Przez kilka sekund będzie można to cofnąć.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => {
          deleteWithUndo(db, ids);
          refresh();
          selection.clear();
        },
      },
    ]);
  };

  // Indeks A–Z: siatka ma 2 kolumny, a półka z grzbietami kilka płyt na desce, więc cel to numer wiersza.
  // Pasek indeksu zabiera miejsce z prawej, więc grzbiety na desce liczone są już z nim.
  const alphaKeys = useMemo(
    () => alphaIndexKeys(shown.view, shown.sort, visible, groups),
    [shown.view, shown.sort, visible, groups],
  );
  const showAlpha = alphaKeys !== null && alphaKeys.length >= ALPHA_INDEX_MIN_ITEMS;
  const rightInset = showAlpha ? ALPHA_INDEX_INSET : 0;
  // Grzbiety mają różną szerokość (CD, winyl), więc dla półki numer deski każdej płyty.
  const columns = useMemo(
    () =>
      spines
        ? rowIndexes(spineRowsFor(visible, width, rightInset))
        : shown.view === 'grid' && density === 'normal'
          ? 2
          : 1,
    [spines, visible, width, rightInset, shown.view, density],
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
  // Stałe funkcje, żeby kafelki i grzbiety w `memo` nie rysowały się od nowa przy każdej zmianie ekranu.
  const pressAlbum = useStableCallback((id: string) =>
    moving ? moveBefore(id) : selecting ? selection.toggle(id) : openAlbum(id),
  );
  const longPressAlbum = useStableCallback((id: string) => (moving ? moveBefore(id) : startSelection(id)));

  return (
    <>
      <Stack.Screen
        options={{
          title: moving
            ? `Przesuń: ${selection.selected.size}`
            : selecting
              ? `Zaznaczono: ${selection.selected.size}`
              : 'Shelfi',
          headerRight: () =>
            selecting ? (
              <View style={styles.headerIcons}>
                <HeaderIcon
                  icon="checkmark-done-outline"
                  label="Zaznacz wszystkie widoczne"
                  onPress={() => selection.selectAll(visible.map((item) => item.id))}
                />
                <HeaderIcon icon="close" label="Zakończ zaznaczanie" onPress={selection.clear} />
              </View>
            ) : (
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
      <AutoBackupErrorBanner store={kv} onPress={() => router.push('/backup')} />
      {bulkMessage ? (
        <View style={styles.bulkMessage}>
          <ActionMessage text={bulkMessage} />
        </View>
      ) : null}
      <View style={styles.listArea}>
        {shown.view === 'artists' ? (
          <ShelfByArtist
            groups={groups}
            onPress={pressAlbum}
            onLongPress={longPressAlbum}
            selected={selection.selected}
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
            onPress={pressAlbum}
            onLongPress={longPressAlbum}
            selected={selection.selected}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        ) : density === 'compact' ? (
          <ShelfList
            items={visible}
            ListHeaderComponent={header}
            emptyText={emptyText}
            onPress={pressAlbum}
            onLongPress={longPressAlbum}
            selected={selection.selected}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        ) : (
          <ShelfGrid
            items={visible}
            ListHeaderComponent={header}
            emptyText={emptyText}
            onPress={pressAlbum}
            onLongPress={longPressAlbum}
            selected={selection.selected}
            ListFooterComponent={footer}
            listRef={listRef}
            rightInset={rightInset}
          />
        )}
        {alphaTargets ? <AlphaIndexBar available={available} onSelect={scrollToLetter} /> : null}
      </View>
      {moving ? (
        <ShelfMoveBar count={selection.selected.size} onEnd={() => moveBefore(null)} onCancel={() => setMoving(false)} />
      ) : selecting ? (
        <ShelfSelectionBar
          genres={selectedGenres}
          onFormat={changeFormat}
          onGenres={changeGenres}
          onDelete={confirmDelete}
          onMove={filter.view === 'artists' ? undefined : startMove}
        />
      ) : null}
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    headerIcons: { flexDirection: 'row', gap: 4 },
    listArea: { flex: 1 },
    bulkMessage: { paddingHorizontal: 12, paddingTop: 8 },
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
