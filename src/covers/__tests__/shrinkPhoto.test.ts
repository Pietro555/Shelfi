import { shrinkPhoto } from '../shrinkPhoto';

const mockResize = jest.fn();
let mockFail = false;

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({
      resize(size: object) {
        mockResize(size);
        return this;
      },
      renderAsync: async () => {
        if (mockFail) throw new Error('nie da się odczytać');
        return { saveAsync: async () => ({ uri: 'file:///cache/small.jpg' }), release: () => {} };
      },
      release: () => {},
    }),
  },
}));

beforeEach(() => {
  mockResize.mockClear();
  mockFail = false;
});

test('duże zdjęcie jest zmniejszane po dłuższym boku, małe zostaje bez zmian', async () => {
  expect(await shrinkPhoto({ uri: 'file:///a.jpg', width: 4000, height: 3000 })).toBe('file:///cache/small.jpg');
  expect(await shrinkPhoto({ uri: 'file:///b.jpg', width: 3000, height: 4000 })).toBe('file:///cache/small.jpg');
  expect(mockResize.mock.calls).toEqual([[{ width: 1000 }], [{ height: 1000 }]]);
  expect(await shrinkPhoto({ uri: 'file:///c.jpg', width: 800, height: 800 })).toBe('file:///c.jpg');
  expect(mockResize).toHaveBeenCalledTimes(2);
});

test('gdy zmniejszenie się nie uda, zostaje oryginał', async () => {
  mockFail = true;
  expect(await shrinkPhoto({ uri: 'file:///a.jpg', width: 4000, height: 3000 })).toBe('file:///a.jpg');
});
