ALTER TABLE `albums` ADD `favorite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `albums` ADD `catalog_number` text;--> statement-breakpoint
ALTER TABLE `albums` ADD `country` text;