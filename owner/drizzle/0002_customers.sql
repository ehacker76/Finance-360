CREATE TABLE customers (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, verifier TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE books (owner TEXT PRIMARY KEY, revision INTEGER NOT NULL,data TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE login_sessions (hash TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE membership (owner TEXT NOT NULL, business TEXT NOT NULL, person TEXT NOT NULL, email TEXT NOT NULL, scope TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, account TEXT, PRIMARY KEY(owner,business,person));
--> statement-breakpoint
CREATE INDEX membership_customer ON membership(account);
--> statement-breakpoint
CREATE TABLE attempts (bucket TEXT PRIMARY KEY, tally INTEGER NOT NULL, ends INTEGER NOT NULL);
