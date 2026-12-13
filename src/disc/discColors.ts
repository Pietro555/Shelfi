import type { DiscColor } from '@/shelf/types';

/** Kolory winylu do wyboru (kolejność w edycji). `fill` – kolor rysowanej płyty. */
export const DISC_COLORS: { id: DiscColor; label: string; fill: string }[] = [
  { id: 'black', label: 'Czarny', fill: '#16181C' },
  { id: 'white', label: 'Biały', fill: '#ECEAE4' },
  { id: 'red', label: 'Czerwony', fill: '#B3202A' },
  { id: 'blue', label: 'Niebieski', fill: '#1F4E9C' },
  { id: 'green', label: 'Zielony', fill: '#2C7A3F' },
  { id: 'yellow', label: 'Żółty', fill: '#E8C224' },
  { id: 'orange', label: 'Pomarańczowy', fill: '#E06A1B' },
  { id: 'purple', label: 'Fioletowy', fill: '#5E2D8C' },
  { id: 'pink', label: 'Różowy', fill: '#E58FB0' },
  { id: 'clear', label: 'Przezroczysty', fill: 'rgba(200,210,220,0.45)' },
  { id: 'marbled', label: 'Marmurkowy', fill: '#7A5C8E' },
];

export const discColorInfo = (id: DiscColor | null) => DISC_COLORS.find((c) => c.id === (id ?? 'black'))!;

const WORDS: [RegExp, DiscColor][] = [
  [/\b(black)\b/, 'black'],
  [/\b(white)\b/, 'white'],
  [/\b(red)\b/, 'red'],
  [/\b(blue)\b/, 'blue'],
  [/\b(green)\b/, 'green'],
  [/\b(yellow)\b/, 'yellow'],
  [/\b(orange)\b/, 'orange'],
  [/\b(purple|violet)\b/, 'purple'],
  [/\b(pink)\b/, 'pink'],
];

/**
 * Podpowiedź koloru winylu z opisu wydania MusicBrainz (np. „red vinyl”). Zwykłe słowo koloru liczy się tylko
 * razem z „vinyl”/„LP”/„wax”, żeby nazwy („Red Hot Chili Peppers”, „The Black Album”) nie dawały koloru.
 */
export function guessDiscColor(text: string | null | undefined): DiscColor | null {
  const t = (text ?? '').toLowerCase();
  if (/\b(clear|transparent|translucent)\b/.test(t)) return 'clear';
  if (/\b(marbled?|splatter|swirl)\b/.test(t)) return 'marbled';
  if (!/\b(vinyl|\d*lp|wax)\b/.test(t)) return null;
  // „transparent blue” wyżej daje clear; z kilku kolorów wygrywa pierwszy w tekście.
  let best: { at: number; color: DiscColor } | null = null;
  for (const [re, color] of WORDS) {
    const m = re.exec(t);
    if (m && (!best || m.index < best.at)) best = { at: m.index, color };
  }
  return best?.color ?? null;
}
