-- Visitor events for /admin/visitors (see src/lib/analytics.ts). Already applied to the live gurk-analytics database.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  day TEXT NOT NULL,
  type TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL DEFAULT '',
  visitor TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  q TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS events_day_type ON events(day, type);
CREATE INDEX IF NOT EXISTS events_sku ON events(sku, type);
