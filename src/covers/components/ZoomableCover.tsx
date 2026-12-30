import { useState } from 'react';
import { Pressable } from 'react-native';

import { AlbumCover } from '@/shelf/components/AlbumCover';

import { CoverViewer } from './CoverViewer';

/** Okładka otwierana stuknięciem na pełnym ekranie; bez obrazu – zwykły kafelek zastępczy. */
export function ZoomableCover({ title, coverPath, size }: { title: string; coverPath: string | null; size: number }) {
  const [open, setOpen] = useState(false);
  if (!coverPath) return <AlbumCover title={title} coverPath={null} size={size} />;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Powiększ okładkę: ${title}`}
      >
        <AlbumCover title={title} coverPath={coverPath} size={size} />
      </Pressable>
      {open ? <CoverViewer title={title} coverPath={coverPath} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
