import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import { ShelfList } from '@/shelf/components/ShelfList';
import { ShelfSearch, ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import { useShelfDensity } from '@/shelf/density';
import { filterShelf, type ShelfFilter } from '@/shelf/filterShelf';
import { groupByArtist } from '@/shelf/groupByArtist';
import { listShelf } from '@/shelf/repository';
import { seedSampleData } from '@/shelf/sampleData';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { HeaderIcon } from '@/ui/HeaderIcon';
import { Text } from '@/ui/Text';
import { useAvailableUpdate } from '@/update/updateState';

export default function ShelfScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [filter, setFilter] = useState<ShelfFilter>({ query: '', format: 'ALL', sort: 'artist', view: 'grid' });
  const [density, setDensity] = useShelfDensity();
  const update = useAvailableUpdate();
  const visible = useMemo(() => filterShelf(items, filter), [items, filter]);
  const groups = useMemo(() => (filter.view === 'artists' ? groupByArtist(visible) : []), [visible, filter.view]);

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

  const toolbar = items.length > 0 ? <ShelfToolbar value={filter} onChange={setFilter} count={visible.length} /> : null;
  const emptyText = items.length > 0 ? 'Nic nie pasuje do wyszukiwania' : 'Twoja półka jest pusta';
  const openAlbum = (id: string) => router.push({ pathname: '/album/[id]', params: { id } });

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerIcons}>
              <HeaderIcon icon="dice-outline" label="Losuj płytę" onPress={() => router.push('/random')} />
              {filter.view === 'artists' ? null : density === 'compact' ? (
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
      {filter.view === 'artists' ? (
        <ShelfByArtist
          groups={groups}
          onPress={openAlbum}
          onArtistPress={(name) => router.push({ pathname: '/artist/[name]', params: { name } })}
          ListHeaderComponent={toolbar}
          emptyText={emptyText}
        />
      ) : density === 'compact' ? (
        <ShelfList
          items={visible}
          ListHeaderComponent={toolbar}
          emptyText={emptyText}
          onPress={openAlbum}
          ListFooterComponent={footer}
        />
      ) : (
        <ShelfGrid
          items={visible}
          ListHeaderComponent={toolbar}
          emptyText={emptyText}
          onPress={openAlbum}
          ListFooterComponent={footer}
        />
      )}
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    headerIcons: { flexDirection: 'row', gap: 4 },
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
  });
