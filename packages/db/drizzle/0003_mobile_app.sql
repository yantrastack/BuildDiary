CREATE TABLE `device_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`device_id` integer NOT NULL,
	`kind` text NOT NULL,
	`detail` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`device_id`) REFERENCES `site_devices`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `device_events_device_idx` ON `device_events` (`device_id`);--> statement-breakpoint
CREATE TABLE `idempotency_keys` (
	`key` text NOT NULL,
	`user_id` integer NOT NULL,
	`status` integer NOT NULL,
	`response` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idempotency_keys_uq` ON `idempotency_keys` (`user_id`,`key`);--> statement-breakpoint
CREATE TABLE `measurements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text,
	`label` text NOT NULL,
	`value_mm` integer NOT NULL,
	`method` text DEFAULT 'tape' NOT NULL,
	`note` text,
	`created_by` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notification_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`ref` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_log_uq` ON `notification_log` (`user_id`,`kind`,`ref`);--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`endpoint` text NOT NULL,
	`keys` text,
	`device_name` text,
	`last_ok_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_unique` ON `push_subscriptions` (`endpoint`);--> statement-breakpoint
CREATE TABLE `site_devices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`key_hash` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`camera` text,
	`last_seen_at` integer,
	`meta` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `site_devices_key_hash_unique` ON `site_devices` (`key_hash`);--> statement-breakpoint
CREATE TABLE `upload_intents` (
	`key` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`folder` text NOT NULL,
	`name` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`document_id` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `attendance` ADD `method` text;--> statement-breakpoint
ALTER TABLE `attendance` ADD `lat` real;--> statement-breakpoint
ALTER TABLE `attendance` ADD `lng` real;--> statement-breakpoint
ALTER TABLE `attendance` ADD `on_site` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `lat` real;--> statement-breakpoint
ALTER TABLE `documents` ADD `lng` real;--> statement-breakpoint
ALTER TABLE `documents` ADD `taken_at` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `duration_s` real;--> statement-breakpoint
ALTER TABLE `documents` ADD `version_of` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `source` text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE `sessions` ADD `client` text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE `sessions` ADD `device_name` text;--> statement-breakpoint
ALTER TABLE `sessions` ADD `last_seen_at` integer;