CREATE TABLE `chat_items` (
	`position` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`content` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_items_id_unique` ON `chat_items` (`id`);--> statement-breakpoint
CREATE INDEX `chat_items_project` ON `chat_items` (`project_id`);--> statement-breakpoint
CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`path` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`duration` real,
	`width` integer,
	`height` integer,
	`has_audio` integer NOT NULL,
	`codec` text,
	`forgotten` integer DEFAULT false NOT NULL,
	`added_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_path_unique` ON `media` (`path`);--> statement-breakpoint
CREATE TABLE `presets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`content` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `project_media` (
	`project_id` text NOT NULL,
	`media_id` text NOT NULL,
	`src` text NOT NULL,
	`added_at` integer NOT NULL,
	PRIMARY KEY(`project_id`, `media_id`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`path` text NOT NULL,
	`finished` integer DEFAULT false NOT NULL,
	`changed_at` integer NOT NULL,
	`moved_at` integer NOT NULL,
	`notice` text,
	`layout` text NOT NULL,
	`model` text,
	`permission` text DEFAULT 'full' NOT NULL,
	`session_id` text
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`onboarded` integer DEFAULT false NOT NULL,
	`theme` text DEFAULT 'system' NOT NULL,
	`agent_enabled` integer DEFAULT true NOT NULL
);
