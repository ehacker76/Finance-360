ALTER TABLE customers ADD COLUMN recovery_hash TEXT;
--> statement-breakpoint
ALTER TABLE customers ADD COLUMN generation INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE login_sessions ADD COLUMN generation INTEGER NOT NULL DEFAULT 0;
