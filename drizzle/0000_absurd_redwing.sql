CREATE TABLE `album_artists` (
	`album_id` text NOT NULL,
	`artist_id` text NOT NULL,
	`position` integer NOT NULL,
	`join_phrase` text,
	PRIMARY KEY(`album_id`, `position`),
	FOREIGN KEY (`album_id`) REFERENCES `albums`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`artist_id`) REFERENCES `artists`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `albums` (
	`id` text PRIMARY KEY NOT NULL,
	`mbid` text,
	`release_group_mbid` text,
	`source` text NOT NULL,
	`title` text NOT NULL,
	`year` integer,
	`label` text,
	`barcode` text,
	`format` text DEFAULT 'CD' NOT NULL,
	`cover_path` text,
	`added_at` integer NOT NULL,
	`notes` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `albums_mbid_unique` ON `albums` (`mbid`);--> statement-breakpoint
CREATE TABLE `artists` (
	`id` text PRIMARY KEY NOT NULL,
	`mbid` text,
	`name` text NOT NULL,
	`sort_name` text,
	`type` text,
	`country` text,
	`life_span` text,
	`bio` text,
	`bio_lang` text,
	`bio_source_url` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `artists_mbid_unique` ON `artists` (`mbid`);--> statement-breakpoint
CREATE TABLE `tracks` (
	`id` text PRIMARY KEY NOT NULL,
	`album_id` text NOT NULL,
	`disc_no` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	`length_ms` integer,
	FOREIGN KEY (`album_id`) REFERENCES `albums`(`id`) ON UPDATE no action ON DELETE cascade
);
