ALTER TABLE `projects` DROP COLUMN `permission`;--> statement-breakpoint
DELETE FROM `chat_items` WHERE json_extract(`content`, '$._tag') = 'Approval';
