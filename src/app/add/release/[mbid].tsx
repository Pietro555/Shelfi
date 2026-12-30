import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { loadExtras } from '@/add/releaseExtras';
import { findSameAlbum, sameAlbumLabel } from '@/add/sameAlbum';
import { withScannedBarcode } from '@/add/scannedBarcode';
import { extrasDeps, loadRelease } from '@/add/services';
import { useReleasePreview } from '@/add/useReleasePreview';
import { deleteCoverFile } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { NetworkError } from '@/musicbrainz/client';
import { OfflineError } from '@/offline/offlineMode';
import { previewDeps } from '@/preview/services';
import { useTrackPreviews } from '@/preview/useTrackPreviews';
import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';
import { addAlbum } from '@/shelf/repository';
import { DuplicateAlbumError, type AlbumDetails, type NewAlbum } from '@/shelf/types';
import { playSound } from '@/sound/playSound';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

/** Podgląd wydania z MusicBrainz przed dodaniem na półkę. Okładka, płyta i opisy artystów doładowują się w tle. */
export default function ReleasePreviewScreen() {
  const styles = useThemedStyles(makeStyles);
  // `barcode` – zeskanowany kod spoza MusicBrainz, zapisywany przy wydaniu bez własnego kodu.
  // `artist` – podgląd otwarty z ekranu artysty: po dodaniu powrót tam zamiast na półkę.
  const { mbid, barcode, artist } = useLocalSearchParams<{ mbid: string; barcode?: string; artist?: string }>();
  const db = useDb();
  const deps = useMemo(() => {
    const extras = extrasDeps(db);
    return {
      loadRelease,
      loadExtras: (album: NewAlbum, on: Parameters<typeof loadExtras>[2]) => loadExtras(album, extras, on),
      deleteFile: deleteCoverFile,
    };
  }, [db]);
  const { album, error, extrasLoading, waitForExtras, markAdded } = useReleasePreview(mbid, deps);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  // Blokada natychmiastowa: `disabled` działa dopiero po ponownym renderze, a dwa stuknięcia mogą przyjść wcześniej.
  const addingNow = useRef(false);
  // Ten album na półce (to samo wydanie albo inne z tej samej grupy) – liczone raz po pobraniu wydania.
  const albumMbid = album?.mbid ?? null;
  const releaseGroupMbid = album?.releaseGroupMbid ?? null;
  const same = useMemo(
    () => findSameAlbum(db, { mbid: albumMbid, releaseGroupMbid }),
    [db, albumMbid, releaseGroupMbid],
  );
  const details = useMemo(() => (album ? previewDetails(withScannedBarcode(album, barcode)) : null), [album, barcode]);
  // Odsłuch fragmentów przed dodaniem; milknie po wyjściu z podglądu.
  const previews = useTrackPreviews(details, previewDeps);
  const stopPreview = previews.stop;
  useFocusEffect(useCallback(() => stopPreview, [stopPreview]));

  if (error) {
    return (
      <View style={styles.center}>
        <Text>
          {error instanceof OfflineError
            ? error.message
            : error instanceof NetworkError
              ? `Nie udało się połączyć z MusicBrainz.\n(${error.message})`
              : 'Nie udało się pobrać szczegółów płyty.'}
        </Text>
      </View>
    );
  }
  if (!album) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.muted}>Pobieram szczegóły płyty…</Text>
      </View>
    );
  }

  // Naciśnięte w trakcie doładowania: czeka na okładkę i opisy (każdy dodatek ma limit czasu), potem dodaje.
  const add = async () => {
    if (addingNow.current) return;
    addingNow.current = true;
    setAdding(true);
    setAddError(null);
    const complete = await waitForExtras();
    if (!complete) return; // ekran zamknięty w międzyczasie
    try {
      addAlbum(db, withScannedBarcode(complete, barcode), Date.now(), deleteCoverFile);
      markAdded();
      playSound('added');
      if (artist) {
        router.dismissTo({ pathname: '/artist/[name]', params: { name: artist } });
      } else {
        router.dismissTo('/');
      }
    } catch (e) {
      addingNow.current = false;
      setAdding(false);
      if (e instanceof DuplicateAlbumError) {
        setDuplicateId(e.existingId);
      } else {
        // Błąd zapisu (np. brak miejsca): komunikat zamiast cichego wyjątku; pliki podglądu zostają do ponowienia.
        setAddError(`Nie udało się dodać płyty: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  };

  const showAlbum = (id: string) => router.push({ pathname: '/album/[id]', params: { id } });
  const exactId = duplicateId ?? same.exact?.id ?? null;
  const editions = same.editions;

  const actions = exactId ? (
    <View style={styles.duplicate}>
      <Text style={styles.duplicateText}>Ta płyta jest już na półce.</Text>
      <Button label="Pokaż" variant="secondary" onPress={() => showAlbum(exactId)} />
    </View>
  ) : (
    <View>
      {editions.length > 0 ? (
        <View style={styles.duplicate}>
          <Text style={styles.duplicateText}>Masz już ten album na półce: {sameAlbumLabel(editions)}</Text>
          <Text style={styles.duplicateHint}>Możesz dodać także to wydanie.</Text>
          <Button label="Pokaż" variant="secondary" onPress={() => showAlbum(editions[0].id)} />
        </View>
      ) : null}
      {extrasLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="small" />
          <Text style={styles.muted}>Pobieram okładkę i opis artysty…</Text>
        </View>
      ) : null}
      <Button
        label={adding ? 'Kończę pobieranie…' : 'Dodaj na półkę'}
        icon="add-circle-outline"
        onPress={() => void add()}
        disabled={adding}
        style={styles.addButton}
      />
      {addError ? <Text style={styles.addError}>{addError}</Text> : null}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: album.title }} />
      <AlbumDetailsView album={details ?? previewDetails(album)} actions={actions} previews={previews} />
    </>
  );
}

function previewDetails(a: NewAlbum): AlbumDetails {
  const credit = a.artists
    .map((c, i) => c.artist.name + (i < a.artists.length - 1 ? (c.joinPhrase ?? ', ') : ''))
    .join('');
  return {
    id: '',
    mbid: a.mbid ?? null,
    title: a.title,
    artistCredit: credit,
    year: a.year ?? null,
    label: a.label ?? null,
    barcode: a.barcode ?? null,
    favorite: false,
    catalogNumber: a.catalogNumber ?? null,
    country: a.country ?? null,
    format: a.format ?? 'CD',
    source: a.source,
    coverPath: a.coverPath ?? null,
    discImagePath: a.discImagePath ?? null,
    discColor: a.discColor ?? null,
    speed: a.speed ?? null,
    speedGuessed: a.speedGuessed ?? false,
    notes: a.notes ?? null,
    genres: a.genres ?? null,
    spotifyUrl: a.spotifyUrl ?? null,
    youtubeUrl: a.youtubeUrl ?? null,
    updatedAt: null,
    addedAt: 0,
    artistImagePath: a.artists[0]?.artist.imagePath ?? null,
    artists: a.artists.map((c, i) => ({
      id: String(i),
      mbid: c.artist.mbid ?? null,
      name: c.artist.name,
      bio: c.artist.bio ?? null,
      bioLang: c.artist.bioLang ?? null,
      bioSourceUrl: c.artist.bioSourceUrl ?? null,
      imagePath: c.artist.imagePath ?? null,
      joinPhrase: c.joinPhrase ?? null,
    })),
    tracks: a.tracks.map((t) => ({
      discNo: t.discNo ?? 1,
      side: t.side ?? null,
      position: t.position,
      title: t.title,
      lengthMs: t.lengthMs ?? null,
      artistCredit: t.artistCredit ?? null,
    })),
  };
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      padding: 24,
    },
    muted: { color: t.colors.textMuted },
    duplicateText: { color: t.colors.warningText, fontWeight: '600', textAlign: 'center' },
    duplicateHint: { color: t.colors.warningText, textAlign: 'center' },
    addButton: { marginTop: 8 },
    addError: { marginTop: 8, textAlign: 'center', color: t.colors.danger },
    loading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 },
    duplicate: {
      marginTop: 8,
      gap: 8,
      padding: 12,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.warningBg,
      alignItems: 'center',
    },
  });
