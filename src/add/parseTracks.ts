import type { TrackInput } from '@/shelf/types';

const TRAILING_TIME = /\s+(\d{1,3}):([0-5]\d)$/;
/** Wykonawca przed kreską: „Kult | Arahja” (sama kreska na początku = bez wykonawcy). */
const TRACK_ARTIST = /^(?:([^|].*?)\s)?\|\s+(.+)$/;
/** Nagłówek strony winyla: „Strona A” (też „Side A”). */
const SIDE_HEADER = /^(?:strona|side)\s+([a-z])$/i;
/** Nagłówek kolejnej płyty w zestawie: „Płyta 2” (też „Plyta 2”, „CD 2”, „Disc 2”). */
const DISC_HEADER = /^(?:płyta|plyta|cd|disc)\s+(\d{1,2})$/i;

/**
 * Lista utworów wpisana ręcznie: jedna linia = jeden utwór, opcjonalny czas „m:ss” na końcu.
 * Składanka: „Artysta | Tytuł”. Linie „Strona A” ustawiają stronę winyla kolejnych utworów, a „Płyta 2” zaczyna
 * kolejną płytę (pozycje od 1).
 */
export function parseTracks(text: string): TrackInput[] {
  const result: TrackInput[] = [];
  let discNo: number | undefined;
  let side: string | undefined;
  let position = 0;
  for (const line of text.split('\n').map((l) => l.trim())) {
    if (!line) continue;
    const disc = DISC_HEADER.exec(line);
    if (disc) {
      discNo = Number(disc[1]);
      position = 0;
      continue;
    }
    const sideMatch = SIDE_HEADER.exec(line);
    if (sideMatch) {
      side = sideMatch[1].toUpperCase();
      continue;
    }
    const credit = TRACK_ARTIST.exec(line);
    const artistCredit = credit?.[1]?.trim();
    const text = credit ? credit[2] : line;
    const match = TRAILING_TIME.exec(text);
    position++;
    result.push({
      ...(discNo !== undefined ? { discNo } : {}),
      position,
      ...(side !== undefined ? { side } : {}),
      ...(artistCredit ? { artistCredit } : {}),
      title: match ? text.slice(0, match.index).trim() : text,
      lengthMs: match ? (Number(match[1]) * 60 + Number(match[2])) * 1000 : null,
    });
  }
  return result;
}

interface FormattableTrack {
  discNo?: number;
  position?: number;
  side?: string | null;
  title: string;
  artistCredit?: string | null;
  lengthMs: number | null;
}

/** Odwrotność `parseTracks` – do wypełnienia formularza edycji (nagłówki płyt tylko przy kilku płytach). */
export function formatTracks(tracks: FormattableTrack[]): string {
  const multiDisc = new Set(tracks.map((t) => t.discNo ?? 1)).size > 1;
  const lines: string[] = [];
  tracks.forEach((t, i) => {
    const prev = tracks[i - 1];
    const newDisc = multiDisc && (!prev || (prev.discNo ?? 1) !== (t.discNo ?? 1));
    if (newDisc) lines.push(`Płyta ${t.discNo ?? 1}`);
    if (t.side && (newDisc || !prev || prev.side !== t.side)) lines.push(`Strona ${t.side}`);
    // Tytuł z kreską dostaje ją też na początku, żeby jego część nie została odczytana jako wykonawca.
    const prefix = t.artistCredit ? `${t.artistCredit} | ` : TRACK_ARTIST.test(t.title) ? '| ' : '';
    const title = `${prefix}${t.title}`;
    lines.push(t.lengthMs == null ? title : `${title} ${formatLength(t.lengthMs)}`);
  });
  return lines.join('\n');
}

function formatLength(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
