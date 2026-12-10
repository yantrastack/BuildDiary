CREATE TABLE `design_assets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`color` text,
	`file_key` text,
	`data` text,
	`author` text NOT NULL,
	`ip` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `design_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`thread` text NOT NULL,
	`role` text NOT NULL,
	`text` text NOT NULL,
	`meta` text,
	`author` text,
	`ip` text,
	`tokens` integer DEFAULT 0 NOT NULL,
	`cost` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `design_messages_thread_idx` ON `design_messages` (`thread`);--> statement-breakpoint
CREATE TABLE `design_versions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`version` integer NOT NULL,
	`status` text DEFAULT 'saved' NOT NULL,
	`spec` text NOT NULL,
	`note` text,
	`author` text NOT NULL,
	`based_on` integer,
	`ip` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `design_versions_room_version` ON `design_versions` (`room_id`,`version`);--> statement-breakpoint
CREATE TRIGGER `design_versions_no_update` BEFORE UPDATE ON `design_versions` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `design_versions_no_delete` BEFORE DELETE ON `design_versions` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `design_assets_no_update` BEFORE UPDATE ON `design_assets` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `design_assets_no_delete` BEFORE DELETE ON `design_assets` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `design_messages_no_update` BEFORE UPDATE ON `design_messages` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `design_messages_no_delete` BEFORE DELETE ON `design_messages` BEGIN SELECT RAISE(ABORT, 'design history is append-only'); END;
