import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORMAT_LABEL } from '../albumMeta';
import type { AlbumDetails } from '../types';
import { ArtistAvatar } from './ArtistAvatar';
import { CoverWithDisc } from '@/disc/CoverWithDisc';
import { ListenButtons } from '@/listen/ListenButtons';
import { listenLinks } from '@/listen/listenLinks';
import { PriceCheck } from '@/price/PriceCheck';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface Props {
  album: AlbumDetails;
  /** Brak – widok podglądu bez przycisku usuwania. */
  onDelete?: () => void;
  /** Przyciski pod okładką i danymi płyty, przed listą utworów (np. „Dodaj na półkę”). */
  actions?: React.ReactNode;
  /** Stuknięcie w artystę (ekran artysty); brak – artysta jako zwykły tekst (np. podgląd przed dodaniem). */
  onArtistPress?: () => void;
}

/** Czas utworu w formacie m:ss. */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Nagłówki i numery utworów: winyl ze stronami – „Strona A” i numery „A1”, „A2”; bez stron – „Płyta N”
 * (tylko przy kilku płytach) i pozycja na płycie.
 */
export function trackGroups(
  tracks: AlbumDetails['tracks'],
): { header: string | null; number: string }[] {
  const bySide = tracks.some((t) => t.side);
  const multiDisc = new Set(tracks.map((t) => t.discNo)).size > 1;
  let inSide = 0;
  return tracks.map((t, i) => {
    const prev = tracks[i - 1];
    if (bySide) {
      const newSide = !prev || prev.side !== t.side;
      inSide = newSide ? 1 : inSide + 1;
      return { header: newSide && t.side ? `Strona ${t.side}` : null, number: `${t.side ?? ''}${inSide}` };
    }
    const newDisc = multiDisc && (!prev || prev.discNo !== t.discNo);
    return { header: newDisc ? `Płyta ${t.discNo}` : null, number: String(t.position) };
  });
}

export function AlbumDetailsView({ album, onDelete, actions, onArtistPress }: Props) {
  const styles = useThemedStyles(makeStyles);
  const groups = trackGroups(album.tracks);
  const speed = album.format === 'VINYL' && album.speed ? `${album.speed} obr./min` : null;
  const meta = [album.year, album.label, FORMAT_LABEL[album.format], speed].filter(Boolean).join(' · ');
  const bios = album.artists.filter((a) => a.bio);
  const links = listenLinks(album);
  // Dolny margines na pasek nawigacji systemu (Android edge-to-edge), żeby nic go nie zasłaniał.
  const { bottom } = useSafeAreaInsets();

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + bottom }]}>
      <View style={styles.header}>
        <CoverWithDisc album={album} size={200} />
        <Text style={styles.title}>{album.title}</Text>
        {onArtistPress ? (
          <Pressable
            style={styles.artistLink}
            onPress={onArtistPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Artysta: ${album.artistCredit}`}
          >
            <Text style={styles.artist}>{album.artistCredit}</Text>
            <Ionicons name="chevron-forward" size={16} style={styles.artist} />
          </Pressable>
        ) : (
          <Text style={styles.artist}>{album.artistCredit}</Text>
        )}
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        {speed && album.speedGuessed ? (
          <Text style={styles.note}>Obroty szacowane – mogą być nieprawidłowe.</Text>
        ) : null}
        {album.genres?.length ? (
          <View style={styles.genres}>
            {album.genres.map((g) => (
              <Text key={g} style={styles.genre}>
                {g}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      {actions}

      <ListenButtons links={links} />
      <PriceCheck album={album} />

      <Text style={styles.section}>Utwory</Text>
      <View style={styles.card}>
        {album.tracks.map((t, i) => (
          <View key={`${t.discNo}-${t.position}`}>
            {groups[i].header ? (
              <Text style={[styles.disc, i > 0 && styles.divider]}>{groups[i].header}</Text>
            ) : null}
            <View style={[styles.track, i > 0 && styles.divider]}>
              <Text style={styles.trackNo}>{groups[i].number}</Text>
              <Text style={styles.trackTitle}>{t.title}</Text>
              {t.lengthMs != null ? <Text style={styles.trackLength}>{formatDuration(t.lengthMs)}</Text> : null}
            </View>
          </View>
        ))}
      </View>

      {bios.length > 0 ? (
        <>
          <Text style={styles.section}>O artyście</Text>
          {bios.map((a) => (
            <View key={a.id} style={[styles.card, styles.bio]}>
              <View style={styles.bioHeader}>
                <ArtistAvatar name={a.name} imagePath={a.imagePath} size={56} />
                <Text style={styles.bioName}>{a.name}</Text>
              </View>
              <Text style={styles.bioText}>{a.bio}</Text>
            </View>
          ))}
        </>
      ) : null}

      {onDelete ? (
        <Button label="Usuń z półki" variant="danger" icon="trash-outline" onPress={onDelete} style={styles.delete} />
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 4 },
    header: { alignItems: 'center', gap: 4, marginBottom: 12 },
    title: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 12 },
    artistLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    artist: { fontSize: 16, textAlign: 'center', color: t.colors.accent, fontWeight: '600' },
    meta: { color: t.colors.textMuted },
    note: { color: t.colors.textMuted, fontSize: 12, fontStyle: 'italic', textAlign: 'center' },
    genres: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 6 },
    genre: {
      fontSize: 13,
      color: t.colors.text,
      backgroundColor: t.colors.surfaceAlt,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
      overflow: 'hidden',
    },
    section: {
      color: t.colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginTop: 20,
      marginBottom: 6,
      marginLeft: 4,
    },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      paddingHorizontal: 14,
    },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.border },
    disc: { fontWeight: '600', color: t.colors.textMuted, paddingVertical: 8 },
    track: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
    trackNo: { width: 22, color: t.colors.textMuted, fontVariant: ['tabular-nums'], textAlign: 'right' },
    trackTitle: { flex: 1 },
    trackLength: { color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
    bio: { paddingVertical: 14, gap: 8, marginBottom: 8 },
    bioHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bioName: { fontWeight: '700', fontSize: 16, flex: 1 },
    bioText: { lineHeight: 21 },
    delete: { marginTop: 24 },
  });
