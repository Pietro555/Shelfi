/** Kolor grzbietu z pikseli okładki – czysta logika, bez modułów natywnych. */

/** Liczba kubełków barwy (co 30°). */
const HUE_BUCKETS = 12;
/** Piksel liczy się jako kolorowy od tego nasycenia (0–1). */
const MIN_SATURATION = 0.25;
/** Prawie czarne i prawie białe piksele nie są kolorem okładki, tylko tłem lub napisem. */
const MIN_LIGHTNESS = 0.12;
const MAX_LIGHTNESS = 0.9;
/** Gdy kolorowych pikseli jest mniej, okładka jest „bez koloru” – bierzemy jej średnią. */
const MIN_COLORFUL_SHARE = 0.1;

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/**
 * Kolor grzbietu z pikseli RGBA (np. okładka zmniejszona do 24×24): dominujący nasycony odcień
 * (średnia pikseli z najliczniejszego kubełka barwy), a dla okładek prawie bez koloru średnia całości.
 * `null` dla pustego obrazu.
 */
export function pickSpineColor(rgba: Uint8Array): string | null {
  const sums = Array.from({ length: HUE_BUCKETS }, () => ({ r: 0, g: 0, b: 0, n: 0 }));
  let all = { r: 0, g: 0, b: 0, n: 0 };
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    all = { r: all.r + r, g: all.g + g, b: all.b + b, n: all.n + 1 };
    const hi = Math.max(r, g, b) / 255;
    const lo = Math.min(r, g, b) / 255;
    const l = (hi + lo) / 2;
    if (l < MIN_LIGHTNESS || l > MAX_LIGHTNESS || hi === lo) continue;
    const s = (hi - lo) / (1 - Math.abs(2 * l - 1));
    if (s < MIN_SATURATION) continue;
    const bucket = sums[Math.floor(hue(r, g, b) / (360 / HUE_BUCKETS)) % HUE_BUCKETS];
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n += 1;
  }
  if (all.n === 0) return null;
  const best = sums.reduce((a, b) => (b.n > a.n ? b : a));
  const src = best.n >= all.n * MIN_COLORFUL_SHARE ? best : all;
  return toHex(src.r / src.n, src.g / src.n, src.b / src.n);
}

function hue(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Względna jasność koloru `#rrggbb` (WCAG). */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Napis na grzbiecie: biały albo prawie czarny – ten, który daje większy kontrast. */
export function spineTextColor(background: string): '#FFFFFF' | '#111111' {
  const l = luminance(background);
  const withWhite = 1.05 / (l + 0.05);
  const withBlack = (l + 0.05) / (luminance('#111111') + 0.05);
  return withWhite >= withBlack ? '#FFFFFF' : '#111111';
}

/** Czy wartość to zapisany kolor grzbietu `#rrggbb`. */
export function isSpineColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}
