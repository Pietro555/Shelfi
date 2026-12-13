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

const COLOR_WORDS: [string, DiscColor][] = [
  ['black', 'black'],
  ['white', 'white'],
  ['red', 'red'],
  ['blue', 'blue'],
  ['green', 'green'],
  ['yellow', 'yellow'],
  ['orange', 'orange'],
  ['purple', 'purple'],
  ['violet', 'purple'],
  ['pink', 'pink'],
];
const COLOR_RE = new RegExp(`^(${COLOR_WORDS.map(([w]) => w).join('|')})$`);
const MEDIUM_RE = /^(vinyl|\d*lp|wax)$/;
/** Ile słów może dzielić kolor od „vinyl”/„LP” („180g red vinyl”, „2LP, yellow”). */
const MAX_GAP = 2;

/**
 * Podpowiedź koloru winylu z opisu wydania MusicBrainz (np. „red vinyl”). Słowo koloru liczy się tylko obok
 * „vinyl”/„LP”/„wax”, żeby nazwy („Red Hot Chili Peppers”, „The Black Album”) i „white label” nie dawały koloru.
 */
export function guessDiscColor(text: string | null | undefined): DiscColor | null {
  const t = (text ?? '').toLowerCase().replace(/\bwhite[- ]label\b/g, ' ');
  if (/\b(clear|transparent|translucent)\b/.test(t)) return 'clear';
  if (/\b(marbled?|splatter|swirl)\b/.test(t)) return 'marbled';
  const words = t.split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    if (!COLOR_RE.test(words[i])) continue;
    const near = words.slice(Math.max(0, i - MAX_GAP), i + MAX_GAP + 1);
    if (near.some((w) => MEDIUM_RE.test(w))) {
      return COLOR_WORDS.find(([w]) => w === words[i])![1];
    }
  }
  return null;
}
