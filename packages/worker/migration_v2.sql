-- Create school_calendar table
CREATE TABLE IF NOT EXISTS school_calendar (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL, -- YYYY-MM-DD
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  applies_to TEXT NOT NULL,
  is_workday INTEGER NOT NULL,
  notes TEXT,
  created_by TEXT,
  created_at TEXT,
  updated_at TEXT
);

-- Create official_events table
CREATE TABLE IF NOT EXISTS official_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  date_start TEXT NOT NULL,
  date_end TEXT NOT NULL,
  applies_to TEXT NOT NULL,
  allowed_divisions TEXT, -- JSON string
  allowed_teacher_uids TEXT, -- JSON string
  location_name TEXT,
  latitude REAL,
  longitude REAL,
  radius_meters INTEGER,
  allow_check_in INTEGER DEFAULT 0,
  allow_check_out INTEGER DEFAULT 1,
  affects_score INTEGER DEFAULT 0,
  notes TEXT,
  created_by TEXT,
  created_at TEXT,
  updated_at TEXT
);

-- Create teacher_special_statuses table
CREATE TABLE IF NOT EXISTS teacher_special_statuses (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  date_start TEXT NOT NULL,
  date_end TEXT NOT NULL,
  status_type TEXT NOT NULL,
  title TEXT NOT NULL,
  score_effect TEXT NOT NULL,
  notes TEXT,
  approved_by TEXT,
  approved_at TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY(uid) REFERENCES users(uid)
);

-- Add columns to attendance table safely (checked or just executed)
ALTER TABLE attendance ADD COLUMN is_holiday INTEGER DEFAULT 0;
ALTER TABLE attendance ADD COLUMN holiday_title TEXT;
ALTER TABLE attendance ADD COLUMN event_id TEXT;
ALTER TABLE attendance ADD COLUMN event_title TEXT;
ALTER TABLE attendance ADD COLUMN special_status_id TEXT;
ALTER TABLE attendance ADD COLUMN location_status TEXT;
ALTER TABLE attendance ADD COLUMN checkout_verification_status TEXT DEFAULT 'not_required';
ALTER TABLE attendance ADD COLUMN checkout_verification_notes TEXT;
ALTER TABLE attendance ADD COLUMN approved_by_admin INTEGER DEFAULT 0;
