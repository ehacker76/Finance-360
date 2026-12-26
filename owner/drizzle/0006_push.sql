CREATE TABLE push_devices(
 channel TEXT PRIMARY KEY, owner TEXT NOT NULL, generation INTEGER NOT NULL,
 endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
 details INTEGER NOT NULL, sent TEXT NOT NULL DEFAULT '', retry INTEGER NOT NULL DEFAULT 0, tested INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX push_owner ON push_devices(owner);
--> statement-breakpoint
CREATE INDEX push_queue ON push_devices(sent,retry);
