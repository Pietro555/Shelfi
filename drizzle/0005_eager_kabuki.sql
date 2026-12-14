CREATE INDEX `album_artists_artist_idx` ON `album_artists` (`artist_id`);--> statement-breakpoint
CREATE INDEX `albums_barcode_idx` ON `albums` (`barcode`);--> statement-breakpoint
CREATE INDEX `albums_release_group_idx` ON `albums` (`release_group_mbid`);--> statement-breakpoint
CREATE INDEX `tracks_album_idx` ON `tracks` (`album_id`);