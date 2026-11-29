CREATE TABLE IF NOT EXISTS store_analytics_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL CHECK(event_type IN ('page_view','add_to_cart','checkout_started','order_submitted')),
  page_path TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_store_analytics_created ON store_analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_analytics_type ON store_analytics_events(event_type,created_at DESC);