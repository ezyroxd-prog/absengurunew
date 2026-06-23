DROP TABLE IF EXISTS users;
CREATE TABLE users (
  uid TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT,
  role TEXT NOT NULL,
  phone TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  face_descriptor TEXT, -- JSON string of 128 float values
  photo_url TEXT,
  division TEXT,
  division_label TEXT,
  division_location_name TEXT,
  deleted_at TEXT,
  deleted_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

DROP TABLE IF EXISTS attendance;
CREATE TABLE attendance (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  date TEXT NOT NULL,
  division TEXT,
  location_name TEXT,
  check_in_time TEXT,
  check_out_time TEXT,
  lat_in REAL,
  lng_in REAL,
  lat_out REAL,
  lng_out REAL,
  face_verified_in INTEGER DEFAULT 0,
  face_verified_out INTEGER DEFAULT 0,
  is_within_area INTEGER DEFAULT 0,
  status TEXT NOT NULL,
  notes TEXT,
  modified_by_admin INTEGER DEFAULT 0,
  modified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(uid) REFERENCES users(uid)
);

DROP TABLE IF EXISTS teacher_scores;
CREATE TABLE teacher_scores (
  id TEXT PRIMARY KEY, -- composite: uid_year_month
  uid TEXT NOT NULL,
  full_name TEXT NOT NULL,
  division TEXT,
  division_label TEXT,
  month TEXT NOT NULL,
  year INTEGER NOT NULL,
  total_work_days INTEGER NOT NULL,
  total_tepat_waktu INTEGER NOT NULL,
  total_terlambat INTEGER NOT NULL,
  total_tidak_hadir INTEGER NOT NULL,
  total_izin INTEGER NOT NULL,
  total_sakit INTEGER NOT NULL,
  total_check_out_missing INTEGER NOT NULL,
  attendance_percentage REAL NOT NULL,
  punctuality_percentage REAL NOT NULL,
  score REAL NOT NULL,
  predicate TEXT NOT NULL,
  notes TEXT,
  generated_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(uid) REFERENCES users(uid)
);

DROP TABLE IF EXISTS monthly_summaries;
CREATE TABLE monthly_summaries (
  rekapId TEXT PRIMARY KEY, -- composite: uid_year_month
  uid TEXT NOT NULL,
  month TEXT NOT NULL,
  year INTEGER NOT NULL,
  total_hadir INTEGER NOT NULL,
  total_terlambat INTEGER NOT NULL,
  total_tidak_hadir INTEGER NOT NULL,
  total_hari_kerja INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(uid) REFERENCES users(uid)
);

DROP TABLE IF EXISTS audit_logs;
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  target_uid TEXT NOT NULL,
  target_name TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  performed_at TEXT NOT NULL,
  details TEXT
);

-- Indexes to optimize queries
CREATE INDEX IF NOT EXISTS idx_attendance_uid_date ON attendance(uid, date);
CREATE INDEX IF NOT EXISTS idx_school_calendar_date ON school_calendar(date);
CREATE INDEX IF NOT EXISTS idx_teacher_special_statuses_uid_date ON teacher_special_statuses(uid, date_start, date_end);
CREATE INDEX IF NOT EXISTS idx_official_events_date ON official_events(date_start, date_end);

