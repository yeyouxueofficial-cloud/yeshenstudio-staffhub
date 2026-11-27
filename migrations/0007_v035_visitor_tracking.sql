-- v0.3.5: visitor tracking metadata; never store raw IP addresses.
ALTER TABLE site_visit_logs ADD COLUMN user_agent TEXT;
CREATE INDEX IF NOT EXISTS idx_site_visit_visitor_created
  ON site_visit_logs(visitor_key_hash, created_at DESC);
