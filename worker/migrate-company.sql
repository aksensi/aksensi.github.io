-- Apply once to the existing database before deploying the company-aware Worker.
-- Existing recommendations retain an unknown company; no values are fabricated.
ALTER TABLE recommendations ADD COLUMN company TEXT NOT NULL DEFAULT '' CHECK(length(company)<=140);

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
