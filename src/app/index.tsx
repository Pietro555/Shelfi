import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect } from 'expo-router';
import type { ComponentProps } from 'react';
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
import { useTheme } from '@/theme/ThemeProvider';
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

  // Przykładowe płyty: w trybie deweloperskim albo w eksporcie do zrzutów ekranu (EXPO_PUBLIC_SAMPLE_DATA=1).
  const footer = __DEV__ || process.env.EXPO_PUBLIC_SAMPLE_DATA === '1' ? (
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
              <HeaderIcon icon="scan-outline" label="Skanuj" onPress={() => router.push('/add/scan')} />
              <HeaderIcon icon="add" label="Dodaj" onPress={() => router.push('/add')} />
              <HeaderIcon icon="settings-outline" label="Ustawienia" onPress={() => router.push('/settings')} />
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

function HeaderIcon({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => ({ padding: 6, borderRadius: 20, opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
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
