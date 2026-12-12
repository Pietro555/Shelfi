import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import { ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import { filterShelf, type ShelfFilter } from '@/shelf/filterShelf';
import { listShelf } from '@/shelf/repository';
import { seedSampleData } from '@/shelf/sampleData';
import type { ShelfItem } from '@/shelf/types';

export default function ShelfScreen() {
  const db = useDb();
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [filter, setFilter] = useState<ShelfFilter>({ query: '', format: 'ALL', sort: 'artist' });
  const visible = useMemo(() => filterShelf(items, filter), [items, filter]);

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
      <ShelfGrid
        items={visible}
        ListHeaderComponent={
          items.length > 0 ? <ShelfToolbar value={filter} onChange={setFilter} count={visible.length} /> : null
        }
        emptyText={items.length > 0 ? 'Nic nie pasuje do wyszukiwania' : 'Twoja półka jest pusta'}
        onPress={(id) => router.push({ pathname: '/album/[id]', params: { id } })}
        ListFooterComponent={footer}
      />
    </>
  );
}

const styles = StyleSheet.create({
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
  devButtonText: { color: '#666' },
});
