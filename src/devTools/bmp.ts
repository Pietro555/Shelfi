/**
 * Nieskompresowany obraz BMP (24 bity). Tylko do danych testowych: `jpeg-js` nie koduje w Hermesie
 * (potrzebuje `Buffer`), a BMP potrafi otworzyć `expo-image-manipulator` i zapisać jako JPEG.
 */
export function makeBmp(width: number, height: number, pixel: (x: number, y: number) => [number, number, number]) {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const size = 54 + rowSize * height;
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x42; // B
  bytes[1] = 0x4d; // M
  view.setUint32(2, size, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, rowSize * height, true);
  for (let y = 0; y < height; y++) {
    // BMP zapisuje wiersze od dołu
    const row = 54 + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x, y);
      bytes[row + x * 3] = b;
      bytes[row + x * 3 + 1] = g;
      bytes[row + x * 3 + 2] = r;
    }
  }
  return bytes;
}
