import { router, Stack } from 'expo-router';

import { AlbumForm } from '@/add/components/AlbumForm';
import { formToNewAlbum } from '@/add/formMapping';
import { saveCoverFromDevice } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { addAlbum } from '@/shelf/repository';

export default function ManualAddScreen() {
  const db = useDb();
  return (
    <>
      <Stack.Screen options={{ title: 'Dodaj ręcznie' }} />
      <AlbumForm
        submitLabel="Dodaj na półkę"
        onSubmit={(values) => {
          const coverPath = values.coverUri ? saveCoverFromDevice(values.coverUri) : null;
          addAlbum(db, formToNewAlbum(values, coverPath));
          router.dismissTo('/');
        }}
      />
    </>
  );
}
