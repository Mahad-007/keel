CREATE TABLE `project_alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`band` text NOT NULL,
	`reason` text,
	`first_warned_on` text NOT NULL,
	`last_warned_on` text NOT NULL,
	`warned_count` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_alerts_project_id_idx` ON `project_alerts` (`project_id`);