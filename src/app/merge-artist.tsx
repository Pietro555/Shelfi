import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { findMergeSources, listMergeTargets, mergeArtists, type MergeTarget } from '@/artist/mergeArtists';
import { deleteCoverFile } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { albumCountLabel } from '@/shelf/components/ShelfByArtist';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { EmptyState } from '@/ui/EmptyState';
import { Text, TextInput } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

/** Wybór artysty, z którym łączymy ręcznego artystę z ekranu `?name=…` (płyty przechodzą, duplikat znika). */
export default function MergeArtistScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const db = useDb();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const sources = useMemo(() => findMergeSources(db, name), [db, name]);
  const targets = useMemo(() => listMergeTargets(db, sources, query), [db, sources, query]);
  const sourceName = sources[0]?.name ?? name;

  const merge = (target: MergeTarget) => {
    try {
      mergeArtists(db, sources, target.id).forEach(deleteCoverFile);
    } catch (e) {
      setError(`Nie udało się połączyć: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    // Wraca do ekranu artysty, który pokazuje już połączonego artystę.
    router.dismissTo({ pathname: '/artist/[name]', params: { name: target.name } });
  };

  const confirm = (target: MergeTarget) =>
    Alert.alert(
      'Połączyć artystów?',
      `Płyty artysty „${sourceName}” przejdą do „${target.name}”, a „${sourceName}” zniknie z listy artystów.`,
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Połącz', onPress: () => merge(target) },
      ],
    );

  return (
    <>
      <Stack.Screen options={{ title: 'Połącz z artystą' }} />
      <FlatList
        data={targets}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, bottomPadding]}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.muted}>
              Wybierz artystę, do którego mają przejść płyty „{sourceName}”. Podobne nazwy są na górze.
            </Text>
            <TextInput
              accessibilityLabel="Szukaj artysty"
              placeholder="Szukaj artysty"
              value={query}
              onChangeText={setQuery}
            />
            <ActionMessage text={error} />
          </View>
        }
        ListEmptyComponent={<EmptyState text={query ? 'Brak artystów o takiej nazwie' : 'Brak innych artystów'} />}
        renderItem={({ item }) => {
          const label = `${item.name}, ${albumCountLabel(item.albumCount)}`;
          return (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => confirm(item)}
            >
              <View style={styles.texts}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.muted}>
                  {albumCountLabel(item.albumCount)}
                  {item.mbid ? ' · MusicBrainz' : ' · dodany ręcznie'}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 12, gap: 8, flexGrow: 1 },
    header: { gap: 12, marginBottom: 4 },
    muted: { color: t.colors.textMuted },
    texts: { flex: 1, gap: 2 },
    name: { fontSize: 16, fontWeight: '600' },
    row: {
      padding: 12,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    pressed: { opacity: 0.7 },
  });
