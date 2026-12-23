import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { getArtistShelf, type ArtistShelf } from '@/artist/artistShelf';
import { findMergeSources } from '@/artist/mergeArtists';
import { ArtistView } from '@/artist/components/ArtistView';
import { useDiscography } from '@/artist/useDiscography';
import { useDb } from '@/db/DbProvider';
import { useDbRefresh } from '@/db/useDbRefresh';
import { useDeleteUndone } from '@/shelf/pendingDelete';

/** Ekran artysty: dyskografia z MusicBrainz i zaznaczenie płyt z półki. */
export default function ArtistScreen() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const db = useDb();
  const [shelf, setShelf] = useState<ArtistShelf>(() => getArtistShelf(db, name));
  const [canMerge, setCanMerge] = useState(() => findMergeSources(db, name).length > 0);
  // Po powrocie z płyty (np. usuniętej albo edytowanej) albo po połączeniu artystów półka artysty może się zmienić.
  const refresh = useCallback(() => {
    setShelf(getArtistShelf(db, name));
    setCanMerge(findMergeSources(db, name).length > 0);
  }, [db, name]);
  useFocusEffect(refresh);
  useDeleteUndone(refresh);
  useDbRefresh(refresh);
  const { state, retry } = useDiscography(shelf.mbid);

  return (
    <>
      <Stack.Screen options={{ title: shelf.name }} />
      <ArtistView
        shelf={shelf}
        discography={state}
        onRetry={retry}
        onOpenAlbum={(id) => router.push({ pathname: '/album/[id]', params: { id } })}
        onAddMissing={(group) =>
          router.push({
            pathname: '/add/edition/[group]',
            params: { group: group.id, title: group.title, artist: name },
          })
        }
        onMerge={canMerge ? () => router.push({ pathname: '/merge-artist', params: { name } }) : undefined}
      />
    </>
  );
}
