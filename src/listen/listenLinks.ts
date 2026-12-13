export interface ListenLinks {
  spotify: string;
  youtube: string;
}

/** Linki „Posłuchaj”: bezpośrednie z MusicBrainz, a bez nich wyszukiwanie „artysta tytuł” (bez kluczy API). */
export function listenLinks(album: {
  title: string;
  artistCredit: string;
  spotifyUrl: string | null;
  youtubeUrl: string | null;
}): ListenLinks {
  const q = encodeURIComponent(`${album.artistCredit} ${album.title}`.trim());
  return {
    spotify: album.spotifyUrl ?? `https://open.spotify.com/search/${q}`,
    youtube: album.youtubeUrl ?? `https://music.youtube.com/search?q=${q}`,
  };
}
