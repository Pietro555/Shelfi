import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { pickRandom, type RandomFormat } from '@/random/pickRandom';
import { spinDelays, spinFrames } from '@/random/spin';
import { artistYear } from '@/shelf/albumMeta';
import { AlbumCover } from '@/shelf/components/AlbumCover';
import { Chips } from '@/shelf/components/ShelfToolbar';
import { useDeleteUndone } from '@/shelf/pendingDelete';
import { listShelf } from '@/shelf/repository';
import type { ShelfItem } from '@/shelf/types';
import { playSound } from '@/sound/playSound';
import { useTheme } from '@/theme/ThemeProvider';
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
/** Gdy na półce są płyty w formacie „Inne” – dodatkowy wybór. */
const FORMATS_WITH_OTHER: { value: RandomFormat; label: string }[] = [
  { value: 'ALL', label: 'Wszystkie' },
  ...FORMATS.slice(1),
  { value: 'OTHER', label: 'Tylko inne' },
];

/** Liczba okładek przewijanych w animacji (ok. 2 s). */
const SPIN_FRAMES = 14;

/** „Czego dziś posłuchać?” – losowanie płyty z półki dopiero po naciśnięciu „Losuj”, z animacją. */
export default function RandomScreen() {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const db = useDb();
  const { width } = useWindowDimensions();
  const bottomPadding = useBottomPadding(16);
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [format, setFormat] = useState<RandomFormat>('ALL');
  /** Okładka pokazywana w trakcie animacji. */
  const [frame, setFrame] = useState<ShelfItem | null>(null);
  /** Wynik losowania (po zakończeniu animacji). */
  const [picked, setPicked] = useState<ShelfItem | null>(null);
  const spinning = frame !== null;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scale] = useState(() => new Animated.Value(1));
  const [reveal] = useState(() => new Animated.Value(0));

  const stopSpin = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFrame(null);
  }, []);
  useEffect(() => stopSpin, [stopSpin]);

  const refresh = useCallback(() => {
    const all = listShelf(db);
    setItems(all);
    // Ta sama płyta ze świeżymi danymi; gdy zniknęła z półki – brak wyniku.
    setPicked((prev) => all.find((i) => i.id === prev?.id) ?? null);
  }, [db]);
  useFocusEffect(refresh);
  useDeleteUndone(refresh);

  const candidates = items.filter((i) => format === 'ALL' || i.format === format);

  const changeFormat = (next: RandomFormat) => {
    stopSpin();
    setFormat(next);
    setPicked(null);
  };

  const spin = () => {
    const final = pickRandom(items, format, picked?.id);
    if (!final) return;
    const frames = spinFrames(candidates, final, SPIN_FRAMES);
    const delays = spinDelays(SPIN_FRAMES);
    setPicked(null);
    reveal.setValue(0);

    const show = (i: number) => {
      setFrame(frames[i]);
      if (i === frames.length - 1) {
        timer.current = setTimeout(() => {
          timer.current = null;
          setFrame(null);
          setPicked(final);
          playSound('ding');
          scale.setValue(0.85);
          Animated.parallel([
            Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
            Animated.timing(reveal, { toValue: 1, duration: 250, useNativeDriver: true }),
          ]).start();
        }, delays[i]);
        return;
      }
      // Krótkie „tyknięcie” okładki (i dźwięku) przy każdej zmianie.
      playSound('tick');
      scale.setValue(0.94);
      Animated.timing(scale, { toValue: 1, duration: Math.min(delays[i], 120), useNativeDriver: true }).start();
      timer.current = setTimeout(() => show(i + 1), delays[i]);
    };
    show(0);
  };

  const cover = Math.min(width - 64, 320);
  const shown = frame ?? picked;

  if (items.length === 0) {
    return <EmptyState text="Twoja półka jest pusta" />;
  }

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Chips options={items.some((i) => i.format === 'OTHER') ? FORMATS_WITH_OTHER : FORMATS} selected={format} onSelect={changeFormat} />
      {candidates.length === 0 ? (
        <EmptyState text="Brak płyt w tym formacie" />
      ) : (
        <View style={styles.pick}>
          <Animated.View style={{ transform: [{ scale }] }}>
            {shown ? (
              <AlbumCover title={shown.title} coverPath={shown.coverPath} size={cover} />
            ) : (
              <View style={[styles.placeholder, { width: cover, height: cover }]}>
                <Ionicons name="dice-outline" size={64} color={theme.colors.textMuted} />
              </View>
            )}
          </Animated.View>
          {picked ? (
            <Animated.View style={[styles.texts, { opacity: reveal }]}>
              <Text style={styles.title}>{picked.title}</Text>
              <Text style={styles.meta}>{artistYear(picked)}</Text>
            </Animated.View>
          ) : (
            <View style={styles.texts}>
              <Text style={styles.meta}>
                {spinning ? ' ' : 'Naciśnij „Losuj”, a Shelfi wybierze płytę'}
              </Text>
            </View>
          )}
          <View style={styles.buttons}>
            {picked ? (
              <>
                <Button
                  label="Otwórz płytę"
                  icon="disc-outline"
                  onPress={() => router.push({ pathname: '/album/[id]', params: { id: picked.id } })}
                />
                <Button label="Losuj jeszcze raz" icon="dice-outline" variant="secondary" onPress={spin} />
              </>
            ) : (
              <Button
                label={spinning ? 'Losuję…' : 'Losuj'}
                icon="dice-outline"
                onPress={spin}
                disabled={spinning}
              />
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: t.space(4), gap: t.space(4) },
    pick: { alignItems: 'center', gap: t.space(2) },
    placeholder: {
      borderRadius: t.radius.m,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: t.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    texts: { alignItems: 'center', gap: t.space(1), marginTop: t.space(2), minHeight: 56 },
    title: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
    meta: { color: t.colors.textMuted, fontSize: 16, textAlign: 'center' },
    buttons: { alignSelf: 'stretch', gap: t.space(2), marginTop: t.space(4) },
  });
