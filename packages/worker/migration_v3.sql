-- Create indexes to optimize check-in/out and score recomputation lookups
CREATE INDEX IF NOT EXISTS idx_attendance_uid_date ON attendance(uid, date);
CREATE INDEX IF NOT EXISTS idx_school_calendar_date ON school_calendar(date);
CREATE INDEX IF NOT EXISTS idx_teacher_special_statuses_uid_date ON teacher_special_statuses(uid, date_start, date_end);
CREATE INDEX IF NOT EXISTS idx_official_events_date ON official_events(date_start, date_end);
