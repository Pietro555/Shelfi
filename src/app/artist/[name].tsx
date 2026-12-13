import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { getArtistShelf, type ArtistShelf } from '@/artist/artistShelf';
import { ArtistView } from '@/artist/components/ArtistView';
import { useDiscography } from '@/artist/useDiscography';
import { useDb } from '@/db/DbProvider';

/** Ekran artysty: dyskografia z MusicBrainz i zaznaczenie płyt z półki. */
export default function ArtistScreen() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const db = useDb();
  const [shelf, setShelf] = useState<ArtistShelf>(() => getArtistShelf(db, name));
  // Po powrocie z płyty (np. usuniętej albo edytowanej) półka artysty może się zmienić.
  useFocusEffect(useCallback(() => setShelf(getArtistShelf(db, name)), [db, name]));
  const { state, retry } = useDiscography(shelf.mbid);

  return (
    <>
      <Stack.Screen options={{ title: shelf.name }} />
      <ArtistView
        shelf={shelf}
        discography={state}
        onRetry={retry}
        onOpenAlbum={(id) => router.push({ pathname: '/album/[id]', params: { id } })}
      />
    </>
  );
}
