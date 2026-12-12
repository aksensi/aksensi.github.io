CREATE TABLE IF NOT EXISTS recommendations (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 role TEXT NOT NULL,
 recommendation TEXT NOT NULL,
 linkedin TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at INTEGER NOT NULL,
 ip_hash TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS recommendations_created ON recommendations(created_at);
CREATE INDEX IF NOT EXISTS recommendations_ip_created ON recommendations(ip_hash,created_at);
CREATE INDEX IF NOT EXISTS recommendations_status ON recommendations(status);
