CREATE TABLE `planner_versions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`version` integer NOT NULL,
	`scene` text NOT NULL,
	`source` text NOT NULL,
	`note` text,
	`author` text NOT NULL,
	`based_on` integer,
	`ip` text,
	`tokens` integer DEFAULT 0 NOT NULL,
	`cost` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `planner_versions_version_unique` ON `planner_versions` (`version`);--> statement-breakpoint
CREATE TRIGGER `planner_versions_no_update` BEFORE UPDATE ON `planner_versions` BEGIN SELECT RAISE(ABORT, 'planner history is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `planner_versions_no_delete` BEFORE DELETE ON `planner_versions` BEGIN SELECT RAISE(ABORT, 'planner history is append-only'); END;
