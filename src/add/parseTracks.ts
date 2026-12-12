import type { TrackInput } from '@/shelf/types';

const TRAILING_TIME = /\s+(\d{1,3}):([0-5]\d)$/;

/** Lista utworów wpisana ręcznie: jedna linia = jeden utwór, opcjonalny czas „m:ss” na końcu. */
export function parseTracks(text: string): TrackInput[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      const match = TRAILING_TIME.exec(line);
      return {
        position: i + 1,
        title: match ? line.slice(0, match.index).trim() : line,
        lengthMs: match ? (Number(match[1]) * 60 + Number(match[2])) * 1000 : null,
      };
    });
}

/** Odwrotność `parseTracks` – do wypełnienia formularza edycji. */
export function formatTracks(tracks: { title: string; lengthMs: number | null }[]): string {
  return tracks
    .map((t) => {
      if (t.lengthMs == null) {
        return t.title;
      }
      const s = Math.round(t.lengthMs / 1000);
      return `${t.title} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    })
    .join('\n');
}
