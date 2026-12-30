import Ionicons from '@expo/vector-icons/Ionicons';
import { Fragment } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORMAT_LABEL } from '../albumMeta';
import type { AlbumDetails } from '../types';
import { ArtistAvatar } from './ArtistAvatar';
import { releaseInfoLine, totalDuration } from '@/details/releaseInfo';
import { CoverWithDisc } from '@/disc/CoverWithDisc';
import { ListenButtons } from '@/listen/ListenButtons';
import { listenLinks } from '@/listen/listenLinks';
import { PreviewBar } from '@/preview/PreviewBar';
import type { TrackPreviews } from '@/preview/useTrackPreviews';
import { PriceCheck } from '@/price/PriceCheck';
import { useTheme } from '@/theme/ThemeProvider';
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
  /** Stuknięcie w artystę (ekran artysty; na płycie wspólnej każdy osobno); brak – artysta jako zwykły tekst (np. podgląd przed dodaniem). */
  onArtistPress?: (name: string) => void;
  /** Przełączenie serduszka (nowa wartość); brak – bez serduszka (podgląd przed dodaniem). */
  onToggleFavorite?: (favorite: boolean) => void;
  /** Odsłuch 30-sekundowych fragmentów; brak – bez przycisków odtwarzania. */
  previews?: TrackPreviews;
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

export function AlbumDetailsView({ album, onDelete, actions, onArtistPress, onToggleFavorite, previews }: Props) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const groups = trackGroups(album.tracks);
  const speed = album.format === 'VINYL' && album.speed ? `${album.speed} obr./min` : null;
  const meta = [album.year, album.label, FORMAT_LABEL[album.format], speed].filter(Boolean).join(' · ');
  const release = releaseInfoLine(album);
  const total = totalDuration(album.tracks);
  const bios = album.artists.filter((a) => a.bio);
  const links = listenLinks(album);
  // Dolny margines na pasek nawigacji systemu (Android edge-to-edge), żeby nic go nie zasłaniał.
  const { bottom } = useSafeAreaInsets();
  const nowPlaying = previews?.current != null ? album.tracks[previews.current] : undefined;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + bottom + (nowPlaying ? 72 : 0) }]}>
        <View style={styles.header}>
          <CoverWithDisc album={album} size={200} />
          <Text style={styles.title}>{album.title}</Text>
          {onArtistPress ? (
            <View style={styles.artistLinks}>
              {album.artists.map((a, i) => (
                <Fragment key={i}>
                  <Pressable
                    style={styles.artistLink}
                    onPress={() => onArtistPress(a.name)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Artysta: ${a.name}`}
                  >
                    <Text style={styles.artist}>{a.name}</Text>
                    <Ionicons name="chevron-forward" size={16} style={styles.artist} />
                  </Pressable>
                  {i < album.artists.length - 1 ? (
                    <Text style={styles.joinPhrase}>{(a.joinPhrase ?? ',').trim()}</Text>
                  ) : null}
                </Fragment>
              ))}
            </View>
          ) : (
            <Text style={styles.artist}>{album.artistCredit}</Text>
          )}
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
          {release ? <Text style={styles.meta}>{release}</Text> : null}
          {album.barcode ? (
            <Text style={styles.meta} selectable>
              Kod kreskowy: {album.barcode}
            </Text>
          ) : null}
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
          {onToggleFavorite ? (
            <Pressable
              style={[styles.favorite, album.favorite && styles.favoriteOn]}
              onPress={() => onToggleFavorite(!album.favorite)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={album.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            >
              <Ionicons
                name={album.favorite ? 'heart' : 'heart-outline'}
                size={18}
                style={album.favorite ? styles.favoriteIconOn : styles.favoriteText}
              />
              <Text style={styles.favoriteText}>{album.favorite ? 'Ulubiona' : 'Dodaj do ulubionych'}</Text>
            </Pressable>
          ) : null}
        </View>

        {actions}

        <ListenButtons links={links} />
        <PriceCheck album={album} />

        <View style={styles.sectionRow}>
          <Text style={styles.section}>Utwory</Text>
          {total ? <Text style={styles.total}>Łącznie {total}</Text> : null}
        </View>
        <View style={styles.card}>
          {album.tracks.map((t, i) => (
            <View key={`${t.discNo}-${t.position}`}>
              {groups[i].header ? (
                <Text style={[styles.disc, i > 0 && styles.divider]}>{groups[i].header}</Text>
              ) : null}
              <View style={[styles.track, i > 0 && styles.divider]}>
                <Text style={styles.trackNo}>{groups[i].number}</Text>
                <View style={styles.trackTitle}>
                  <Text style={previews?.current === i && styles.trackPlaying}>{t.title}</Text>
                  {t.artistCredit ? <Text style={styles.trackArtist}>{t.artistCredit}</Text> : null}
                </View>
                {t.lengthMs != null ? <Text style={styles.trackLength}>{formatDuration(t.lengthMs)}</Text> : null}
                {previews?.available[i] ? (
                  <Pressable
                    onPress={() => previews.toggle(i)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={
                      previews.current === i && previews.playing
                        ? `Pauza: ${t.title}`
                        : `Posłuchaj fragmentu: ${t.title}`
                    }
                  >
                    <Ionicons
                      name={previews.current === i && previews.playing ? 'pause-circle' : 'play-circle-outline'}
                      size={26}
                      color={theme.colors.accent}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </View>
        {previews?.status === 'ready' ? (
          <Text style={styles.previewSource}>Fragmenty 30 s z serwisu Deezer</Text>
        ) : null}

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
      {previews && nowPlaying ? (
        <PreviewBar
          title={nowPlaying.title}
          playing={previews.playing}
          positionSec={previews.positionSec}
          durationSec={previews.durationSec}
          failed={previews.failed}
          onToggle={() => previews.toggle(previews.current!)}
          onStop={previews.stop}
          onSeek={previews.seek}
          bottomInset={bottom}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1 },
    content: { padding: 16, gap: 4 },
    header: { alignItems: 'center', gap: 4, marginBottom: 12 },
    title: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 12 },
    artistLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6 },
    joinPhrase: { fontSize: 16, color: t.colors.textMuted },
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
    sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    total: { color: t.colors.textMuted, fontSize: 13, fontVariant: ['tabular-nums'], marginRight: 4 },
    favorite: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    favoriteOn: { borderColor: t.colors.accent },
    favoriteText: { color: t.colors.text, fontSize: 14 },
    favoriteIconOn: { color: t.colors.accent },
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
    trackArtist: { color: t.colors.textMuted, fontSize: 13 },
    trackPlaying: { color: t.colors.accent, fontWeight: '600' },
    previewSource: { color: t.colors.textMuted, fontSize: 12, marginTop: 6, marginLeft: 4 },
    trackLength: { color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
    bio: { paddingVertical: 14, gap: 8, marginBottom: 8 },
    bioHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bioName: { fontWeight: '700', fontSize: 16, flex: 1 },
    bioText: { lineHeight: 21 },
    delete: { marginTop: 24 },
  });
