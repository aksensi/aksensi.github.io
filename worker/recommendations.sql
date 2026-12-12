CREATE TABLE IF NOT EXISTS recommendations (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 role TEXT NOT NULL,
 company TEXT NOT NULL DEFAULT '' CHECK(length(company)<=140),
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

CREATE TABLE IF NOT EXISTS recommendation_email (
 recommendation_id TEXT PRIMARY KEY REFERENCES recommendations(id) ON DELETE CASCADE,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent')),
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 sent_at INTEGER,
 last_code TEXT
);
CREATE INDEX IF NOT EXISTS recommendation_email_due ON recommendation_email(state,next_attempt);

CREATE TRIGGER IF NOT EXISTS recommendations_company_required_insert
BEFORE INSERT ON recommendations
WHEN length(trim(NEW.company)) < 1
BEGIN
 SELECT RAISE(ABORT, 'Company is required');
END;
CREATE TRIGGER IF NOT EXISTS recommendations_company_required_update
BEFORE UPDATE OF company ON recommendations
WHEN length(trim(NEW.company)) < 1
BEGIN
 SELECT RAISE(ABORT, 'Company is required');
END;
