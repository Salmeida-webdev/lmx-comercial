ALTER TABLE event_log ADD COLUMN evidence_ref TEXT;
--> statement-breakpoint
CREATE TABLE ingest_rate (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at TEXT NOT NULL
);
