CREATE TABLE event_log (
  source TEXT NOT NULL,
  event_key TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  collected_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  digest TEXT NOT NULL,
  PRIMARY KEY (source, event_key, revision)
);
--> statement-breakpoint
CREATE INDEX event_log_time ON event_log (occurred_at);
--> statement-breakpoint
CREATE TABLE ingest_batches (
  source TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  received_at TEXT NOT NULL,
  digest TEXT NOT NULL,
  completeness TEXT NOT NULL,
  result TEXT NOT NULL,
  PRIMARY KEY (source, batch_id)
);
--> statement-breakpoint
CREATE TABLE access_audit (
  id TEXT PRIMARY KEY,
  actor_hash TEXT NOT NULL,
  action TEXT NOT NULL,
  at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX access_audit_time ON access_audit (at);
