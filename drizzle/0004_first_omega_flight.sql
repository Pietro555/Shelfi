ALTER TABLE `albums` ADD `speed` integer;--> statement-breakpoint
ALTER TABLE `albums` ADD `speed_guessed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tracks` ADD `side` text;