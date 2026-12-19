import { makeBmp } from '../bmp';

test('makeBmp: nagłówek BMP 24-bit, wiersze od dołu wyrównane do 4 bajtów', () => {
  const bmp = makeBmp(3, 2, (x, y) => [x * 10, y * 100, 7]);
  const view = new DataView(bmp.buffer);
  expect(String.fromCharCode(bmp[0], bmp[1])).toBe('BM');
  const rowSize = 12; // 3 px * 3 B = 9, wyrównane do 12
  expect(view.getUint32(2, true)).toBe(54 + rowSize * 2);
  expect(bmp.length).toBe(54 + rowSize * 2);
  expect(view.getInt32(18, true)).toBe(3);
  expect(view.getInt32(22, true)).toBe(2);
  expect(view.getUint16(28, true)).toBe(24);
  // pierwszy zapisany wiersz to dolny (y = 1); piksele jako BGR
  expect([...bmp.slice(54, 57)]).toEqual([7, 100, 0]);
  expect([...bmp.slice(54 + rowSize, 54 + rowSize + 3)]).toEqual([7, 0, 0]);
});
