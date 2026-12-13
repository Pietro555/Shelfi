import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { pickRandom, type RandomFormat } from '@/random/pickRandom';
import { artistYear } from '@/shelf/albumMeta';
import { AlbumCover } from '@/shelf/components/AlbumCover';
import { Chips } from '@/shelf/components/ShelfToolbar';
import { listShelf } from '@/shelf/repository';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const FORMATS: { value: RandomFormat; label: string }[] = [
  { value: 'ALL', label: 'Winyle i CD' },
  { value: 'VINYL', label: 'Tylko winyle' },
  { value: 'CD', label: 'Tylko CD' },
];

/** „Czego dziś posłuchać?” – losowa płyta z półki. */
export default function RandomScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const { width } = useWindowDimensions();
  const bottomPadding = useBottomPadding(16);
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [format, setFormat] = useState<RandomFormat>('ALL');
  const [picked, setPicked] = useState<ShelfItem | null>(null);

  // Format w refie: odświeżenie po powrocie (np. po edycji lub usunięciu płyty) losuje w wybranym formacie.
  const formatRef = useRef<RandomFormat>('ALL');

  useFocusEffect(
    useCallback(() => {
      const all = listShelf(db);
      setItems(all);
      // Ta sama płyta ze świeżymi danymi, a gdy zniknęła z półki – nowe losowanie.
      setPicked((prev) => all.find((i) => i.id === prev?.id) ?? pickRandom(all, formatRef.current));
    }, [db]),
  );

  const changeFormat = (next: RandomFormat) => {
    formatRef.current = next;
    setFormat(next);
    setPicked(pickRandom(items, next));
  };
  const again = () => setPicked(pickRandom(items, format, picked?.id));
  const cover = Math.min(width - 64, 320);

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Chips options={FORMATS} selected={format} onSelect={changeFormat} />
      {picked ? (
        <View style={styles.pick}>
          <AlbumCover title={picked.title} coverPath={picked.coverPath} size={cover} />
          <Text style={styles.title}>{picked.title}</Text>
          <Text style={styles.meta}>{artistYear(picked)}</Text>
          <View style={styles.buttons}>
            <Button
              label="Otwórz płytę"
              icon="disc-outline"
              onPress={() => router.push({ pathname: '/album/[id]', params: { id: picked.id } })}
            />
            <Button label="Losuj jeszcze raz" icon="dice-outline" variant="secondary" onPress={again} />
          </View>
        </View>
      ) : (
        <EmptyState text={items.length === 0 ? 'Twoja półka jest pusta' : 'Brak płyt w tym formacie'} />
      )}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: t.space(4), gap: t.space(4) },
    pick: { alignItems: 'center', gap: t.space(2) },
    title: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: t.space(2) },
    meta: { color: t.colors.textMuted, fontSize: 16, textAlign: 'center' },
    buttons: { alignSelf: 'stretch', gap: t.space(2), marginTop: t.space(4) },
  });
