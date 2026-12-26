ALTER TABLE customers ADD COLUMN google_sub TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX google_identity ON customers(google_sub);
--> statement-breakpoint
CREATE TABLE google_challenges (nonce TEXT PRIMARY KEY, expires INTEGER NOT NULL);
