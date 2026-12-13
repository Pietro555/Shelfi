import type { MbRelation } from './types';

export interface StreamingLinks {
  spotifyUrl: string | null;
  youtubeUrl: string | null;
}

const SPOTIFY_ALBUM = /^https?:\/\/open\.spotify\.com\/album\//i;
const YOUTUBE_MUSIC = /^https?:\/\/music\.youtube\.com\//i;
const YOUTUBE = /^https?:\/\/(www\.|m\.)?youtube\.com\//i;

const https = (url: string) => url.replace(/^http:\/\//i, 'https://');

/** Linki do albumu w Spotify i YouTube z relacji URL wydania (MusicBrainz `inc=url-rels`). */
export function streamingLinks(relations: MbRelation[] | undefined): StreamingLinks {
  const urls = (relations ?? []).map((r) => r.url?.resource ?? '').filter(Boolean);
  const spotify = urls.find((u) => SPOTIFY_ALBUM.test(u));
  const youtube = urls.find((u) => YOUTUBE_MUSIC.test(u)) ?? urls.find((u) => YOUTUBE.test(u));
  return {
    spotifyUrl: spotify ? https(spotify) : null,
    youtubeUrl: youtube ? https(youtube) : null,
  };
}
