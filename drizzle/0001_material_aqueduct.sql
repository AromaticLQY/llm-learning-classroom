CREATE TABLE `learning_states` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`mastery` json NOT NULL DEFAULT ('{"httpBasics":0,"qwenParams":0,"textAnnotation":0,"codeStructure":0,"loraBasics":0,"promptEngineering":0}'),
	`totalQuizzes` int NOT NULL DEFAULT 0,
	`correctAnswers` int NOT NULL DEFAULT 0,
	`lastQuizTime` bigint,
	`recentTopics` json NOT NULL DEFAULT ('[]'),
	`weakPoints` json NOT NULL DEFAULT ('[]'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `learning_states_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quiz_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`quizType` varchar(32) NOT NULL,
	`topic` varchar(128) NOT NULL,
	`difficulty` enum('easy','medium','hard') NOT NULL,
	`quizContent` json NOT NULL,
	`userAnswer` text NOT NULL,
	`isCorrect` int NOT NULL,
	`score` int NOT NULL,
	`feedback` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quiz_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `learning_states` ADD CONSTRAINT `learning_states_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quiz_records` ADD CONSTRAINT `quiz_records_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;