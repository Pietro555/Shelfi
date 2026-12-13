import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import { ShelfSearch, ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import { filterShelf, type ShelfFilter } from '@/shelf/filterShelf';
import { groupByArtist } from '@/shelf/groupByArtist';
import { listShelf } from '@/shelf/repository';
import { seedSampleData } from '@/shelf/sampleData';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

export default function ShelfScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [filter, setFilter] = useState<ShelfFilter>({ query: '', format: 'ALL', sort: 'artist', view: 'grid' });
  const visible = useMemo(() => filterShelf(items, filter), [items, filter]);
  const groups = useMemo(() => (filter.view === 'artists' ? groupByArtist(visible) : []), [visible, filter.view]);

  const refresh = useCallback(() => setItems(listShelf(db)), [db]);
  useFocusEffect(refresh);

  const footer = __DEV__ ? (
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
            <View style={styles.headerLinks}>
              <Link href="/add/scan" style={styles.headerLink}>
                Skanuj
              </Link>
              <Link href="/add" style={styles.headerLink}>
                Dodaj
              </Link>
              <Link href="/backup" style={styles.headerLink}>
                Kopia
              </Link>
            </View>
          ),
        }}
      />
      {items.length > 0 ? (
        <ShelfSearch query={filter.query} onChange={(query) => setFilter({ ...filter, query })} />
      ) : null}
      {filter.view === 'artists' ? (
        <ShelfByArtist groups={groups} onPress={openAlbum} ListHeaderComponent={toolbar} emptyText={emptyText} />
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
    headerLinks: { flexDirection: 'row', gap: 16 },
    headerLink: { fontSize: 16, fontWeight: '600', paddingHorizontal: 8 },
    devButton: {
      marginTop: 24,
      padding: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderStyle: 'dashed',
      alignItems: 'center',
    },
    devButtonText: { color: t.colors.textMuted },
  });
