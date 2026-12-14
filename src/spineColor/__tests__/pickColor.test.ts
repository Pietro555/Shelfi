import { isSpineColor, pickSpineColor, spineTextColor } from '../pickColor';

/** Obraz RGBA z listy [kolor, liczba pikseli]. */
function image(parts: [[number, number, number], number][]): Uint8Array {
  const out: number[] = [];
  for (const [[r, g, b], n] of parts) for (let i = 0; i < n; i++) out.push(r, g, b, 255);
  return Uint8Array.from(out);
}

describe('pickSpineColor', () => {
  test('dominujący nasycony kolor wygrywa z bielą i czernią tła', () => {
    const px = image([
      [[250, 250, 250], 300],
      [[5, 5, 5], 150],
      [[200, 30, 30], 100],
      [[30, 60, 200], 40],
    ]);
    expect(pickSpineColor(px)).toBe('#c81e1e');
  });

  test('uśrednia odcienie z jednego kubełka barwy', () => {
    const px = image([
      [[200, 40, 40], 50],
      [[180, 30, 30], 50],
    ]);
    expect(pickSpineColor(px)).toBe('#be2323');
  });

  test('okładka prawie bez koloru: średnia całego obrazu', () => {
    const px = image([
      [[240, 240, 240], 50],
      [[40, 40, 40], 50],
      [[200, 30, 30], 2],
    ]);
    expect(pickSpineColor(px)).toBe('#8d8a8a');
  });

  test('pusty obraz: null', () => {
    expect(pickSpineColor(new Uint8Array())).toBeNull();
  });

  test('pomija przezroczyste piksele', () => {
    const px = Uint8Array.from([255, 0, 0, 0, 0, 0, 255, 255]);
    expect(pickSpineColor(px)).toBe('#0000ff');
  });
});

describe('spineTextColor', () => {
  test('jasny grzbiet – ciemny napis, ciemny – biały', () => {
    expect(spineTextColor('#f5e6a0')).toBe('#111111');
    expect(spineTextColor('#2f5d8a')).toBe('#FFFFFF');
    expect(spineTextColor('#8e3b46')).toBe('#FFFFFF');
  });
});

test('isSpineColor', () => {
  expect(isSpineColor('#a1B2c3')).toBe(true);
  expect(isSpineColor('')).toBe(false);
  expect(isSpineColor('red')).toBe(false);
  expect(isSpineColor(null)).toBe(false);
});
