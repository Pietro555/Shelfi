import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';

import { candidateMeta } from '@/add/components/SearchResults';
import { addAllRunner, useAddAllProgress } from '@/batch/addAllRunner';
import { batchStore, useBatchItems, type BatchItem } from '@/batch/batchStore';
import { searchItem } from '@/batch/resolveItem';
import { addFoundDeps, resolveDeps } from '@/batch/services';
import { batchSummary, statusLabel } from '@/batch/statusLabel';
import { useDb } from '@/db/DbProvider';
import { useExtrasPending } from '@/enrich/extrasQueue';
import { NoInternetBanner } from '@/offline/NoInternetBanner';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

/** Przegląd listy skanowania seryjnego: dodanie znalezionych, wybór wydania, ręczne dodanie, „Zakończ”. */
export default function BatchScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(24);
  const db = useDb();
  const resolve = useMemo(() => resolveDeps(db), [db]);
  const addDeps = useMemo(() => addFoundDeps(db), [db]);
  const items = useBatchItems();
  const summary = batchSummary(items);
  // Dodawanie trwa też po wyjściu z ekranu; ponowne otwarcie pokazuje postęp. Druga pętla się nie uruchomi.
  const progress = useAddAllProgress();
  const pending = useExtrasPending();
  const failed = items.filter((i) => i.status === 'error');
  const [openId, setOpenId] = useState<string | null>(null);

  const addAll = () => void addAllRunner.start(batchStore, addDeps);
  const finish = () => {
    batchStore.clear();
    router.dismissTo('/');
  };
  const manual = (item: BatchItem) =>
    router.push({ pathname: '/add/manual', params: { barcode: item.barcode, batchItem: item.id } });
  const searchByTitle = (item: BatchItem) =>
    router.push({ pathname: '/add', params: { unmatched: item.barcode, batchItem: item.id } });
  const retry = (item: BatchItem) =>
    item.candidate
      ? batchStore.set(item.id, { status: 'found', candidate: item.candidate })
      : void searchItem(batchStore, item, resolve);
  const openAlbum = (id: string) => router.push({ pathname: '/album/[id]', params: { id } });

  const header = (
    <View style={styles.header}>
      <NoInternetBanner text="Brak internetu: kody zostają na liście. Gdy połączenie wróci, ponów wyszukiwanie." />
      {progress ? (
        <View style={styles.progress}>
          <ActivityIndicator />
          <Text>
            Dodaję {Math.min(progress.done + 1, progress.total)} z {progress.total}…
          </Text>
        </View>
      ) : (
        <Button
          label={`Dodaj wszystkie (${summary.found})`}
          icon="add"
          disabled={summary.found === 0}
          onPress={addAll}
        />
      )}
      {failed.length > 1 && !progress ? (
        <Button
          label={`Ponów nieudane (${failed.length})`}
          variant="secondary"
          icon="refresh"
          onPress={() => failed.forEach(retry)}
        />
      ) : null}
      {summary.searching > 0 ? (
        <Text style={styles.muted}>Szukam jeszcze: {summary.searching}. Możesz już dodawać znalezione.</Text>
      ) : null}
      {summary.needsChoice > 0 ? (
        <Text style={styles.muted}>
          Do decyzji: {summary.needsChoice} (wybierz wydanie, szukaj po tytule, dodaj ręcznie albo pomiń).
        </Text>
      ) : null}
      {pending > 0 ? (
        <Text style={styles.muted}>
          Gatunki, linki i opisy artystów dochodzą w tle. Czeka płyt: {pending}. Możesz już zakończyć.
        </Text>
      ) : null}
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      <Button
        label="Skanuj dalej"
        variant="secondary"
        icon="barcode-outline"
        disabled={!!progress}
        onPress={() => router.back()}
      />
      <Button label="Zakończ" variant="secondary" icon="checkmark-done" disabled={!!progress} onPress={finish} />
    </View>
  );

  const renderItem = ({ item }: { item: BatchItem }) => {
    const title = item.candidate?.title ?? item.title;
    const artist = item.candidate?.artistCredit ?? item.artistCredit;
    const busy = item.status === 'searching' || item.status === 'adding';
    const canSkip = !busy && item.status !== 'added' && !progress;
    return (
      <View style={styles.item}>
        <View style={styles.itemHead}>
          {item.candidate?.thumbnailUrl ? (
            <Image source={{ uri: item.candidate.thumbnailUrl }} style={styles.thumb} />
          ) : (
            <View style={styles.thumb} />
          )}
          <View style={styles.texts}>
            <Text style={styles.title} numberOfLines={2}>
              {title ?? `Kod ${item.barcode}`}
            </Text>
            {artist ? <Text numberOfLines={1}>{artist}</Text> : null}
            <View style={styles.statusRow}>
              {busy ? <ActivityIndicator size="small" /> : null}
              <Text style={styles.status}>{statusLabel(item)}</Text>
            </View>
            {item.error ? <Text style={styles.error}>{item.error}</Text> : null}
          </View>
        </View>
        <View style={styles.actions}>
          {item.status === 'many' ? (
            <Button
              label={openId === item.id ? 'Zwiń wydania' : 'Wybierz wydanie'}
              variant="secondary"
              icon="list-outline"
              onPress={() => setOpenId(openId === item.id ? null : item.id)}
            />
          ) : null}
          {item.status === 'none' || item.status === 'many' ? (
            <Button label="Szukaj po tytule" variant="secondary" icon="search" onPress={() => searchByTitle(item)} />
          ) : null}
          {item.status === 'none' || item.status === 'many' ? (
            <Button label="Dodaj ręcznie" variant="secondary" icon="create-outline" onPress={() => manual(item)} />
          ) : null}
          {item.status === 'error' && !progress ? (
            <Button label="Spróbuj ponownie" variant="secondary" icon="refresh" onPress={() => retry(item)} />
          ) : null}
          {(item.status === 'onShelf' || item.status === 'added') && item.albumId ? (
            <Button label="Pokaż" variant="secondary" icon="eye-outline" onPress={() => openAlbum(item.albumId!)} />
          ) : null}
          {canSkip ? (
            <Button label="Pomiń" variant="secondary" icon="close" onPress={() => batchStore.remove(item.id)} />
          ) : null}
        </View>
        {item.status === 'many' && openId === item.id
          ? item.candidates?.map((c) => (
              <Pressable
                key={c.mbid}
                style={({ pressed }) => [styles.candidate, pressed && styles.pressed]}
                accessibilityRole="button"
                onPress={() => {
                  batchStore.set(item.id, { status: 'found', candidate: c });
                  setOpenId(null);
                }}
              >
                <Image source={{ uri: c.thumbnailUrl }} style={styles.candidateThumb} />
                <View style={styles.texts}>
                  <Text style={styles.title} numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {candidateMeta(c)}
                  </Text>
                </View>
              </Pressable>
            ))
          : null}
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: `Lista skanów (${items.length})` }} />
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={<Text style={styles.empty}>Lista jest pusta.</Text>}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={bottomPadding}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    header: { padding: 16, gap: 8 },
    progress: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    muted: { color: t.colors.textMuted, fontSize: 13 },
    footer: { padding: 16, gap: 12 },
    item: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
    itemHead: { flexDirection: 'row', gap: 12 },
    thumb: { width: 56, height: 56, borderRadius: t.radius.s, backgroundColor: t.colors.surfaceAlt },
    texts: { flex: 1, gap: 2 },
    title: { fontWeight: '600' },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    status: { color: t.colors.accent, fontSize: 13 },
    error: { color: t.colors.danger, fontSize: 13 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    candidate: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, paddingLeft: 12 },
    candidateThumb: { width: 40, height: 40, borderRadius: t.radius.s, backgroundColor: t.colors.surfaceAlt },
    pressed: { opacity: 0.7 },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border, marginLeft: 84 },
    empty: { padding: 24, textAlign: 'center', color: t.colors.textMuted },
  });
