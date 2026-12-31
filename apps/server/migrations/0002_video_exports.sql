CREATE TABLE `video_exports` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`version` integer NOT NULL,
	`file` text NOT NULL,
	`edit` text NOT NULL,
	`settings` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`duration` real NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `video_exports_project` ON `video_exports` (`project_id`);