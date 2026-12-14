import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listShelf } from '@/shelf/repository';
import { computeStats, countArtists, decadeLabel, topArtists, type ShelfStats } from '@/stats/stats';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

interface Data {
  stats: ShelfStats;
  artists: number;
  top: { name: string; count: number }[];
}

/** Statystyki kolekcji – liczone z lokalnej bazy. */
export default function StatsScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const bottomPadding = useBottomPadding(16);
  const [data, setData] = useState<Data | null>(null);

  useFocusEffect(
    useCallback(() => {
      setData({ stats: computeStats(listShelf(db)), artists: countArtists(db), top: topArtists(db) });
    }, [db]),
  );

  if (!data) return null;
  const { stats, artists, top } = data;
  if (stats.total === 0) return <EmptyState text="Twoja półka jest pusta" />;

  const bars = [
    ...stats.decades.map((d) => ({ label: decadeLabel(d.decade), count: d.count })),
    ...(stats.noYear > 0 ? [{ label: 'bez roku', count: stats.noYear }] : []),
  ];
  const max = Math.max(...bars.map((b) => b.count));

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <View style={styles.tiles}>
        <Tile label="Płyty" value={stats.total} />
        <Tile label="Artyści" value={artists} />
      </View>
      <View style={styles.tiles}>
        <Tile label="CD" value={stats.cd} />
        <Tile label="Winyle" value={stats.vinyl} />
        {stats.other > 0 ? <Tile label="Inne" value={stats.other} /> : null}
      </View>

      {top.length > 0 ? (
        <>
          <Text style={styles.section}>Najczęstsi artyści</Text>
          <View style={styles.card}>
            {top.map((a, i) => (
              <View key={a.name} style={[styles.row, i > 0 && styles.divider]}>
                <Text style={styles.rank}>{i + 1}.</Text>
                <Text style={styles.label} numberOfLines={1}>
                  {a.name}
                </Text>
                <Text style={styles.count}>{a.count}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.section}>Dekady</Text>
      <View style={[styles.card, styles.bars]}>
        {bars.map((b) => (
          <View key={b.label} style={styles.barRow}>
            <Text style={styles.barLabel}>{b.label}</Text>
            <View style={styles.barTrack}>
              <View style={[styles.bar, { width: `${(b.count / max) * 100}%` }]} />
            </View>
            <Text style={styles.count}>{b.count}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.card, styles.tile]}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: t.space(4), gap: t.space(3) },
    tiles: { flexDirection: 'row', gap: t.space(3) },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
    },
    tile: { flex: 1, padding: t.space(4), gap: 2 },
    tileValue: { fontSize: 28, fontWeight: '700', color: t.colors.text },
    tileLabel: { color: t.colors.textMuted, fontSize: 14 },
    section: {
      color: t.colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginTop: t.space(3),
      marginLeft: t.space(1),
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space(3), paddingHorizontal: t.space(4), minHeight: 48 },
    divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    rank: { color: t.colors.textMuted, width: 20 },
    label: { flex: 1, fontSize: 16 },
    count: { color: t.colors.textMuted, fontSize: 15, minWidth: 24, textAlign: 'right' },
    bars: { padding: t.space(4), gap: t.space(3) },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: t.space(3) },
    barLabel: { width: 84, fontSize: 14 },
    barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: t.colors.background, overflow: 'hidden' },
    bar: { height: 12, borderRadius: 6, backgroundColor: t.colors.primary },
  });
