-- Cloudflare D1 schema for the hosted Mashwar API.
-- Mirrors the PostgreSQL/JPA model of the Spring Boot backend.
CREATE TABLE IF NOT EXISTS rides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rider_name TEXT NOT NULL,
  driver_name TEXT,
  pickup_lat REAL NOT NULL,
  pickup_lng REAL NOT NULL,
  pickup_address TEXT,
  drop_lat REAL NOT NULL,
  drop_lng REAL NOT NULL,
  drop_address TEXT,
  distance_km REAL DEFAULT 0,
  duration_min INTEGER DEFAULT 0,
  fare REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  started_at TEXT,
  completed_at TEXT,
  driver_lat REAL,
  driver_lng REAL,
  rating INTEGER,
  rating_comment TEXT
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  car_model TEXT,
  lat REAL DEFAULT 0,
  lng REAL DEFAULT 0,
  is_online INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_rides_status ON rides(status);
CREATE INDEX IF NOT EXISTS idx_rides_rider ON rides(rider_name);
CREATE INDEX IF NOT EXISTS idx_rides_driver ON rides(driver_name);
