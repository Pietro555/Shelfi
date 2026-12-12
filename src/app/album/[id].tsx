import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';
import { deleteAlbum, getAlbum } from '@/shelf/repository';

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const album = useMemo(() => getAlbum(db, id), [db, id]);

  if (!album) {
    return (
      <View style={styles.center}>
        <Text>Nie znaleziono albumu</Text>
      </View>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Usunąć album z półki?', `${album.artistCredit} – ${album.title}`, [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => {
          deleteAlbum(db, album.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: album.title }} />
      <AlbumDetailsView album={album} onDelete={confirmDelete} />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
