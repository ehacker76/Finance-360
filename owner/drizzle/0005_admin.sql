CREATE TABLE site_manager (singleton INTEGER PRIMARY KEY CHECK(singleton=1), principal TEXT NOT NULL);
--> statement-breakpoint
ALTER TABLE customers ADD COLUMN suspended INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE customers ADD COLUMN last_seen INTEGER;
--> statement-breakpoint
ALTER TABLE login_sessions ADD COLUMN pulse INTEGER;
--> statement-breakpoint
CREATE INDEX session_online ON login_sessions(pulse,account,generation);
--> statement-breakpoint
CREATE INDEX customer_registered ON customers(created);
--> statement-breakpoint
CREATE TABLE account_actions (seq INTEGER PRIMARY KEY, account TEXT NOT NULL, suspended INTEGER NOT NULL, at_ms INTEGER NOT NULL);
