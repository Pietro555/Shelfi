import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { loadReleaseForShelf } from '@/add/services';
import { deleteCoverFile } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { NetworkError } from '@/musicbrainz/client';
import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';
import { addAlbum } from '@/shelf/repository';
import { DuplicateAlbumError, type AlbumDetails, type NewAlbum } from '@/shelf/types';

/** Podgląd wydania z MusicBrainz przed dodaniem na półkę. */
export default function ReleasePreviewScreen() {
  const { mbid } = useLocalSearchParams<{ mbid: string }>();
  const db = useDb();
  const [album, setAlbum] = useState<NewAlbum | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadReleaseForShelf(mbid).then(
      (a) => !cancelled && setAlbum(a),
      (e: unknown) =>
        !cancelled &&
        setError(
          e instanceof NetworkError ? 'Brak połączenia z internetem.' : 'Nie udało się pobrać szczegółów płyty.',
        ),
    );
    return () => {
      cancelled = true;
    };
  }, [mbid]);

  // Okładka pobrana do podglądu, ale płyta niedodana – sprzątamy plik przy wyjściu.
  useEffect(
    () => () => {
      if (album && !added) deleteCoverFile(album.coverPath ?? null);
    },
    [album, added],
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text>{error}</Text>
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

  const add = () => {
    try {
      addAlbum(db, album);
      setAdded(true);
      router.dismissTo('/');
    } catch (e) {
      if (e instanceof DuplicateAlbumError) {
        setDuplicateId(e.existingId);
      } else {
        throw e;
      }
    }
  };

  const footer = duplicateId ? (
    <View style={styles.duplicate}>
      <Text>Ta płyta jest już na półce.</Text>
      <Pressable
        style={styles.secondary}
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/album/[id]', params: { id: duplicateId } })}
      >
        <Text>Pokaż</Text>
      </Pressable>
    </View>
  ) : (
    <Pressable style={styles.primary} onPress={add} accessibilityRole="button">
      <Text style={styles.primaryText}>Dodaj na półkę</Text>
    </Pressable>
  );

  return (
    <>
      <Stack.Screen options={{ title: album.title }} />
      <AlbumDetailsView album={previewDetails(album)} footer={footer} />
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
    format: a.format ?? 'CD',
    source: a.source,
    coverPath: a.coverPath ?? null,
    notes: a.notes ?? null,
    addedAt: 0,
    artists: a.artists.map((c, i) => ({
      id: String(i),
      mbid: c.artist.mbid ?? null,
      name: c.artist.name,
      bio: c.artist.bio ?? null,
      bioLang: c.artist.bioLang ?? null,
      bioSourceUrl: c.artist.bioSourceUrl ?? null,
      joinPhrase: c.joinPhrase ?? null,
    })),
    tracks: a.tracks.map((t) => ({
      discNo: t.discNo ?? 1,
      position: t.position,
      title: t.title,
      lengthMs: t.lengthMs ?? null,
    })),
  };
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  muted: { color: '#666' },
  primary: {
    marginTop: 24,
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#2f3b4c',
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  duplicate: { marginTop: 24, gap: 8, alignItems: 'center' },
  secondary: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2f3b4c',
  },
});
