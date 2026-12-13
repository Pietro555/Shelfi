import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AlbumDetails } from '../types';
import { AlbumCover } from './AlbumCover';
import { ArtistAvatar } from './ArtistAvatar';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

interface Props {
  album: AlbumDetails;
  /** Brak – widok podglądu bez przycisku usuwania. */
  onDelete?: () => void;
  /** Przyciski pod okładką i danymi płyty, przed listą utworów (np. „Dodaj na półkę”). */
  actions?: React.ReactNode;
}

const FORMAT_LABEL = { CD: 'CD', VINYL: 'Winyl' } as const;

/** Czas utworu w formacie m:ss. */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function AlbumDetailsView({ album, onDelete, actions }: Props) {
  const styles = useThemedStyles(makeStyles);
  const multiDisc = new Set(album.tracks.map((t) => t.discNo)).size > 1;
  const meta = [album.year, album.label, FORMAT_LABEL[album.format]].filter(Boolean).join(' · ');
  const bios = album.artists.filter((a) => a.bio);
  // Dolny margines na pasek nawigacji systemu (Android edge-to-edge), żeby nic go nie zasłaniał.
  const { bottom } = useSafeAreaInsets();

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + bottom }]}>
      <View style={styles.header}>
        <AlbumCover title={album.title} coverPath={album.coverPath} size={220} />
        <Text style={styles.title}>{album.title}</Text>
        <Text style={styles.artist}>{album.artistCredit}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>

      {actions}

      <Text style={styles.section}>Utwory</Text>
      {album.tracks.map((t, i) => (
        <View key={`${t.discNo}-${t.position}`}>
          {multiDisc && (i === 0 || album.tracks[i - 1].discNo !== t.discNo) ? (
            <Text style={styles.disc}>Płyta {t.discNo}</Text>
          ) : null}
          <View style={styles.track}>
            <Text style={styles.trackTitle}>{`${t.position}. ${t.title}`}</Text>
            {t.lengthMs != null ? <Text style={styles.trackLength}>{formatDuration(t.lengthMs)}</Text> : null}
          </View>
        </View>
      ))}

      {bios.length > 0 ? (
        <>
          <Text style={styles.section}>O artyście</Text>
          {bios.map((a) => (
            <View key={a.id} style={styles.bio}>
              <View style={styles.bioHeader}>
                <ArtistAvatar name={a.name} imagePath={a.imagePath} size={56} />
                <Text style={styles.bioName}>{a.name}</Text>
              </View>
              <Text>{a.bio}</Text>
            </View>
          ))}
        </>
      ) : null}

      {onDelete ? (
        <Pressable style={styles.delete} onPress={onDelete} accessibilityRole="button">
          <Text style={styles.deleteText}>Usuń z półki</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 4 },
    header: { alignItems: 'center', gap: 4, marginBottom: 8 },
    title: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 8 },
    artist: { fontSize: 16, textAlign: 'center' },
    meta: { color: t.colors.textMuted },
    section: { fontSize: 18, fontWeight: '600', marginTop: 16, marginBottom: 4 },
    disc: { fontWeight: '600', color: t.colors.textMuted, marginTop: 8 },
    track: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 4,
      gap: 8,
    },
    trackTitle: { flex: 1 },
    trackLength: { color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
    bio: { gap: 2, marginBottom: 8 },
    bioHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
    bioName: { fontWeight: '600', fontSize: 16 },
    delete: {
      marginTop: 24,
      padding: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.colors.danger,
      alignItems: 'center',
    },
    deleteText: { color: t.colors.danger, fontWeight: '600' },
  });
