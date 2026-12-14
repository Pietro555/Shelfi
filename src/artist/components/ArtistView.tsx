import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Switch, View } from 'react-native';

import type { ArtistShelf } from '../artistShelf';
import { buildArtistRows, filterRows, type ArtistRow, type RowFilter } from '../matchDiscography';
import type { DiscographyState } from '../useDiscography';
import { AlbumCover } from '@/shelf/components/AlbumCover';
import { ArtistAvatar } from '@/shelf/components/ArtistAvatar';
import { albumCountLabel } from '@/shelf/components/ShelfByArtist';
import { Chips } from '@/shelf/components/ShelfToolbar';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

interface Props {
  shelf: ArtistShelf;
  discography: DiscographyState;
  onOpenAlbum: (id: string) => void;
  onRetry: () => void;
  /** Artysta tylko z płytami ręcznymi: „Połącz z innym artystą” (scalanie duplikatów). */
  onMerge?: () => void;
  /** Stuknięcie brakującego albumu z dyskografii: wybór wydania do dodania. */
  onAddMissing?: (group: { id: string; title: string }) => void;
}

const FILTERS: { value: RowFilter; label: string }[] = [
  { value: 'ALL', label: 'Wszystkie' },
  { value: 'OWNED', label: 'Mam' },
  { value: 'MISSING', label: 'Brakuje' },
];

const OTHER_TYPES_LABEL = 'Pokaż też EP-ki, koncertowe i kompilacje';
const COVER_SIZE = 64;

/** „Masz 1 z 1 albumu”, „Masz 3 z 15 albumów”. */
export function ownedOfLabel(owned: number, total: number): string {
  return `Masz ${owned} z ${total} ${total === 1 ? 'albumu' : 'albumów'}`;
}

/** Ekran artysty: dyskografia z MusicBrainz z zaznaczeniem płyt z półki; bez niej same posiadane płyty. */
export function ArtistView({ shelf, discography, onOpenAlbum, onRetry, onMerge, onAddMissing }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const bottomPadding = useBottomPadding(12);
  const [filter, setFilter] = useState<RowFilter>('ALL');
  const [includeOther, setIncludeOther] = useState(false);

  const entries = discography.status === 'ready' ? discography.entries : null;
  const { rows, ownedCount, totalCount } = useMemo(
    () => buildArtistRows(shelf.albums, entries, { includeOther }),
    [shelf.albums, entries, includeOther],
  );
  const visible = entries ? filterRows(rows, filter) : rows;

  const header = (
    <View style={styles.header}>
      <View style={styles.identity}>
        <ArtistAvatar name={shelf.name} imagePath={shelf.imagePath} size={88} />
        <View style={styles.texts}>
          <Text style={styles.name}>{shelf.name}</Text>
          <Text style={styles.meta}>
            {totalCount !== null
              ? ownedOfLabel(ownedCount, totalCount)
              : `Na półce: ${albumCountLabel(shelf.albums.length)}`}
          </Text>
        </View>
      </View>
      {onMerge ? (
        <Button label="Połącz z innym artystą" icon="git-merge-outline" variant="secondary" onPress={onMerge} />
      ) : null}
      {discography.status === 'loading' ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.meta}>Pobieram dyskografię…</Text>
        </View>
      ) : null}
      {discography.status === 'error' ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>Nie udało się pobrać dyskografii ({discography.message})</Text>
          <Button label="Spróbuj ponownie" icon="refresh" variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
      {discography.status === 'unavailable' ? (
        <Text style={styles.meta}>
          Dyskografia niedostępna: ten artysta ma tylko płyty dodane ręcznie, bez powiązania z MusicBrainz.
        </Text>
      ) : null}
      {entries ? (
        <>
          <Chips options={FILTERS} selected={filter} onSelect={setFilter} />
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{OTHER_TYPES_LABEL}</Text>
            <Switch
              value={includeOther}
              onValueChange={setIncludeOther}
              accessibilityLabel={OTHER_TYPES_LABEL}
              trackColor={{ true: colors.primary }}
            />
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={visible}
      keyExtractor={(r) => r.key}
      contentContainerStyle={[styles.content, bottomPadding]}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState text={filter === 'MISSING' ? 'Masz wszystkie albumy z tej listy' : 'Brak płyt na tej liście'} />
      }
      renderItem={({ item }) => <Row row={item} onOpenAlbum={onOpenAlbum} onAddMissing={onAddMissing} />}
    />
  );
}

function Row({
  row,
  onOpenAlbum,
  onAddMissing,
}: {
  row: ArtistRow;
  onOpenAlbum: (id: string) => void;
  onAddMissing?: Props['onAddMissing'];
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const owned = row.ownedId !== null;
  const content = (
    <>
      <RowCover title={row.title} uri={row.coverUri} />
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={2}>
          {row.title}
        </Text>
        {row.year !== null ? <Text style={styles.meta}>{row.year}</Text> : null}
      </View>
      {owned ? (
        <View style={styles.badge}>
          <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
          <Text style={styles.badgeText}>Na półce</Text>
        </View>
      ) : onAddMissing ? (
        <View style={styles.badge}>
          <Ionicons name="add-circle-outline" size={18} color={colors.textMuted} />
          <Text style={styles.meta}>Brak</Text>
        </View>
      ) : (
        <Text style={styles.meta}>Brak</Text>
      )}
    </>
  );
  // Brakujący album z dyskografii (klucz = grupa wydań): stuknięcie prowadzi do wyboru wydania.
  if (!owned && onAddMissing && !row.key.startsWith('own:')) {
    return (
      <Pressable
        style={[styles.row, styles.missing]}
        onPress={() => onAddMissing({ id: row.key, title: row.title })}
        accessibilityRole="button"
        accessibilityLabel={`${row.title}, brak na półce, dodaj`}
      >
        {content}
      </Pressable>
    );
  }
  if (!owned) {
    return (
      <View style={[styles.row, styles.missing]} accessibilityLabel={`${row.title}, brak na półce`}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      style={styles.row}
      onPress={() => onOpenAlbum(row.ownedId!)}
      accessibilityRole="button"
      accessibilityLabel={`${row.title}, na półce`}
    >
      {content}
    </Pressable>
  );
}

/** Okładka: lokalna albo z Cover Art Archive; gdy obrazu nie ma (404, offline) – kafelek zastępczy. */
function RowCover({ title, uri }: { title: string; uri: string | null }) {
  const styles = useThemedStyles(makeStyles);
  const [failed, setFailed] = useState(false);
  const remote = uri !== null && /^https?:/.test(uri);
  if (!remote || failed) {
    return <AlbumCover title={title} coverPath={remote ? null : uri} size={COVER_SIZE} />;
  }
  return (
    <Image
      source={{ uri: uri! }}
      style={[styles.cover, { width: COVER_SIZE, height: COVER_SIZE }]}
      onError={() => setFailed(true)}
      accessibilityLabel={`Okładka: ${title}`}
    />
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 12, gap: 8, flexGrow: 1 },
    header: { gap: 12, marginBottom: 4 },
    identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    texts: { flex: 1, gap: 2 },
    name: { fontSize: 22, fontWeight: '700' },
    title: { fontSize: 16, fontWeight: '600' },
    meta: { color: t.colors.textMuted },
    status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    notice: { gap: 8, padding: 12, borderRadius: t.radius.m, backgroundColor: t.colors.warningBg },
    noticeText: { color: t.colors.warningText },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    switchLabel: { flex: 1 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 10,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    missing: { opacity: 0.55 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    badgeText: { color: t.colors.accent, fontWeight: '600' },
    cover: {
      borderRadius: t.radius.m,
      backgroundColor: t.colors.surfaceAlt,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.colors.border,
    },
  });
