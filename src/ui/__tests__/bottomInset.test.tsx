import { render, renderHook, screen } from '@testing-library/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import { useBottomPadding } from '@/ui/useBottomPadding';

// Android edge-to-edge: przyciski systemu nachodzą na dół ekranu (np. 48 px).
jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 0, left: 0, right: 0, bottom: 48 });

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

test('useBottomPadding dodaje wysokość przycisków systemu do odstępu', async () => {
  const { result } = await renderHook(() => useBottomPadding(16));
  expect(result.current).toEqual({ paddingBottom: 64 });
});

test('siatka półki i widok artystów mają odstęp na przyciski systemu', async () => {
  await render(<ShelfGrid items={[]} onPress={jest.fn()} />);
  expect(flat(screen.getByTestId('shelf-list').props.contentContainerStyle).paddingBottom).toBe(60);
});

test('widok artystów ma odstęp na przyciski systemu', async () => {
  await render(<ShelfByArtist groups={[]} onPress={jest.fn()} />);
  expect(flat(screen.getByTestId('shelf-list').props.contentContainerStyle).paddingBottom).toBe(60);
});
