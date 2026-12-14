import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listShelf } from '@/shelf/repository';
import {
  genreStats,
  monthLabel,
  monthlyGrowth,
  topLabels,
  type GenreStats,
  type MonthCount,
  type NameCount,
} from '@/stats/collectionStats';
import { computeStats, countArtists, decadeLabel, topArtists, type ShelfStats } from '@/stats/stats';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

interface Data {
  stats: ShelfStats;
  artists: number;
  top: NameCount[];
  genres: GenreStats;
  labels: NameCount[];
  months: MonthCount[];
}

/** Statystyki kolekcji – liczone z lokalnej bazy. */
export default function StatsScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const bottomPadding = useBottomPadding(16);
  const [data, setData] = useState<Data | null>(null);

  useFocusEffect(
    useCallback(() => {
      setData({
        stats: computeStats(listShelf(db)),
        artists: countArtists(db),
        top: topArtists(db),
        genres: genreStats(db),
        labels: topLabels(db),
        months: monthlyGrowth(db),
      });
    }, [db]),
  );

  if (!data) return null;
  const { stats, artists, top, genres, labels, months } = data;
  if (stats.total === 0) return <EmptyState text="Twoja półka jest pusta" />;

  const decades = [
    ...stats.decades.map((d) => ({ name: decadeLabel(d.decade), count: d.count })),
    ...(stats.noYear > 0 ? [{ name: 'bez roku', count: stats.noYear }] : []),
  ];
  const thisMonth = months[months.length - 1].count;
  const lastYear = months.reduce((sum, m) => sum + m.count, 0);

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
          <RankedList items={top} />
        </>
      ) : null}

      <Text style={styles.section}>Dekady</Text>
      <HorizontalBars items={decades} />

      {genres.top.length > 0 ? (
        <>
          <Text style={styles.section}>Gatunki</Text>
          <HorizontalBars items={genres.top} />
          {genres.noGenre > 0 ? <Text style={styles.note}>Bez gatunku: {genres.noGenre}</Text> : null}
        </>
      ) : null}

      {labels.length > 0 ? (
        <>
          <Text style={styles.section}>Wytwórnie</Text>
          <RankedList items={labels} />
        </>
      ) : null}

      <Text style={styles.section}>Przyrost kolekcji</Text>
      <View style={styles.tiles}>
        <Tile label="W tym miesiącu" value={thisMonth} />
        <Tile label="W ostatnich 12 mies." value={lastYear} />
      </View>
      <MonthColumns months={months} />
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

/** Ranking: miejsce, nazwa, liczba płyt. */
function RankedList({ items }: { items: NameCount[] }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      {items.map((a, i) => (
        <View key={a.name} style={[styles.row, i > 0 && styles.divider]}>
          <Text style={styles.rank}>{i + 1}.</Text>
          <Text style={styles.label} numberOfLines={1}>
            {a.name}
          </Text>
          <Text style={styles.count}>{a.count}</Text>
        </View>
      ))}
    </View>
  );
}

/** Poziome paski; najdłuższy = największa liczba. */
function HorizontalBars({ items }: { items: NameCount[] }) {
  const styles = useThemedStyles(makeStyles);
  const max = Math.max(1, ...items.map((b) => b.count));
  return (
    <View style={[styles.card, styles.bars]}>
      {items.map((b) => (
        <View key={b.name} style={styles.barRow}>
          <Text style={styles.barLabel} numberOfLines={1}>
            {b.name}
          </Text>
          <View style={styles.barTrack}>
            <View style={[styles.bar, { width: `${(b.count / max) * 100}%` }]} />
          </View>
          <Text style={styles.count}>{b.count}</Text>
        </View>
      ))}
    </View>
  );
}

const COLUMN_HEIGHT = 96;

/** Pionowe słupki miesięcy (od najstarszego); liczba nad słupkiem, gdy większa od zera. */
function MonthColumns({ months }: { months: MonthCount[] }) {
  const styles = useThemedStyles(makeStyles);
  const max = Math.max(1, ...months.map((m) => m.count));
  return (
    <View style={[styles.card, styles.columns]}>
      {months.map((m) => (
        <View key={`${m.year}-${m.month}`} style={styles.column}>
          <Text style={styles.columnCount}>{m.count > 0 ? m.count : ''}</Text>
          <View style={styles.columnTrack}>
            <View
              style={[
                styles.columnBar,
                { height: m.count > 0 ? Math.max(4, (m.count / max) * COLUMN_HEIGHT) : 0 },
              ]}
            />
          </View>
          <Text style={styles.columnLabel}>{monthLabel(m.month)}</Text>
        </View>
      ))}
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
    note: { color: t.colors.textMuted, fontSize: 14, marginLeft: t.space(1) },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space(3), paddingHorizontal: t.space(4), minHeight: 48 },
    divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    rank: { color: t.colors.textMuted, width: 20 },
    label: { flex: 1, fontSize: 16 },
    count: { color: t.colors.textMuted, fontSize: 15, minWidth: 24, textAlign: 'right' },
    bars: { padding: t.space(4), gap: t.space(3) },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: t.space(3) },
    barLabel: { width: 112, fontSize: 14 },
    barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: t.colors.background, overflow: 'hidden' },
    bar: { height: 12, borderRadius: 6, backgroundColor: t.colors.primary },
    columns: { flexDirection: 'row', padding: t.space(3), gap: 4 },
    column: { flex: 1, alignItems: 'center', gap: 4 },
    columnCount: { color: t.colors.textMuted, fontSize: 11, height: 14 },
    columnTrack: { height: COLUMN_HEIGHT, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
    columnBar: { width: '70%', maxWidth: 20, borderRadius: 4, backgroundColor: t.colors.primary },
    columnLabel: { color: t.colors.textMuted, fontSize: 11 },
  });
