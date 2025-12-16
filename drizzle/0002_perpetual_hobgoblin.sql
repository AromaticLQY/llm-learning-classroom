ALTER TABLE `learning_states` MODIFY COLUMN `mastery` json NOT NULL;--> statement-breakpoint
ALTER TABLE `learning_states` MODIFY COLUMN `recentTopics` json NOT NULL;--> statement-breakpoint
ALTER TABLE `learning_states` MODIFY COLUMN `weakPoints` json NOT NULL;