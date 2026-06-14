import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { sign, verify } from 'hono/jwt';

type Bindings = {
  DB: D1Database;
  BUCKET?: R2Bucket;
  JWT_SECRET?: string;
};

type Variables = {
  jwtPayload: {
    uid: string;
    email: string;
    role: string;
  };
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Enable CORS for frontend dev server
app.use('/*', cors({
  origin: '*', // Allow all for local workshop convenience
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Content-Length'],
  maxAge: 600,
}));

const DEFAULT_JWT_SECRET = 'absenguru-super-secret-key-123';

// Helper to hash password using Web Crypto SHA-256
async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Jakarta Date/Time Helpers
function getJakartaDateTime() {
  const d = new Date();
  // Adjust to UTC+7 (Jakarta time)
  const localTime = d.getTime() + (d.getTimezoneOffset() * 60000) + (3600000 * 7);
  const jakartaDate = new Date(localTime);
  
  const year = jakartaDate.getFullYear();
  const month = String(jakartaDate.getMonth() + 1).padStart(2, '0');
  const day = String(jakartaDate.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;
  
  const hours = String(jakartaDate.getHours()).padStart(2, '0');
  const minutes = String(jakartaDate.getMinutes()).padStart(2, '0');
  const timeStr = `${hours}:${minutes}`;
  
  return { dateStr, timeStr, year, month, day };
}

// Authentication Middleware
async function authMiddleware(c: any, next: any) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized: Missing token' }, 401);
  }
  
  const token = authHeader.split(' ')[1];
  try {
    const secret = c.env.JWT_SECRET || DEFAULT_JWT_SECRET;
    const payload = await verify(token, secret, 'HS256');
    c.set('jwtPayload', payload);
    await next();
  } catch (err: any) {
    console.error("JWT Verification failed:", err);
    return c.json({ error: `Unauthorized: Invalid token - ${err.message}` }, 401);
  }
}

// Auth Endpoints
app.post('/api/auth/login', async (c) => {
  const { email, password } = await c.req.json();
  if (!email || !password) {
    return c.json({ error: 'Email dan password wajib diisi' }, 400);
  }

  const cleanEmail = email.toLowerCase().trim();
  const dbUser = await c.env.DB.prepare(
    'SELECT * FROM users WHERE LOWER(email) = ? AND is_deleted = 0'
  ).bind(cleanEmail).first() as any;

  if (!dbUser) {
    return c.json({ error: 'Email tidak terdaftar' }, 400);
  }

  if (dbUser.is_active === 0) {
    return c.json({ error: 'Akun Anda dinonaktifkan. Hubungi admin.' }, 403);
  }

  // Hash the incoming password to verify
  const hashedInput = await sha256(password);
  if (dbUser.password !== hashedInput) {
    return c.json({ error: 'Password salah' }, 400);
  }

  const secret = c.env.JWT_SECRET || DEFAULT_JWT_SECRET;
  const token = await sign({
    uid: dbUser.uid,
    email: dbUser.email,
    role: dbUser.role
  }, secret, 'HS256');

  // Parse face_descriptor
  let faceDescriptor = null;
  if (dbUser.face_descriptor) {
    try {
      faceDescriptor = JSON.parse(dbUser.face_descriptor);
    } catch (e) {}
  }

  return c.json({
    token,
    user: {
      uid: dbUser.uid,
      full_name: dbUser.full_name,
      email: dbUser.email,
      role: dbUser.role,
      phone: dbUser.phone,
      is_active: dbUser.is_active === 1,
      face_descriptor: faceDescriptor,
      photo_url: dbUser.photo_url,
      division: dbUser.division,
      division_label: dbUser.division_label,
      division_location_name: dbUser.division_location_name,
      created_at: dbUser.created_at,
      updated_at: dbUser.updated_at
    }
  });
});

app.get('/api/auth/me', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  const dbUser = await c.env.DB.prepare(
    'SELECT * FROM users WHERE uid = ? AND is_deleted = 0'
  ).bind(jwt.uid).first() as any;

  if (!dbUser) {
    return c.json({ error: 'Profil tidak ditemukan' }, 404);
  }

  let faceDescriptor = null;
  if (dbUser.face_descriptor) {
    try {
      faceDescriptor = JSON.parse(dbUser.face_descriptor);
    } catch (e) {}
  }

  return c.json({
    uid: dbUser.uid,
    full_name: dbUser.full_name,
    email: dbUser.email,
    role: dbUser.role,
    phone: dbUser.phone,
    is_active: dbUser.is_active === 1,
    face_descriptor: faceDescriptor,
    photo_url: dbUser.photo_url,
    division: dbUser.division,
    division_label: dbUser.division_label,
    division_location_name: dbUser.division_location_name,
    created_at: dbUser.created_at,
    updated_at: dbUser.updated_at
  });
});

// Teachers Management (Admin only / Auth checks)
app.get('/api/teachers', authMiddleware, async (c) => {
  const includeDeleted = c.req.query('include_deleted') === 'true';
  const query = includeDeleted
    ? "SELECT * FROM users WHERE role = 'guru'"
    : "SELECT * FROM users WHERE role = 'guru' AND (is_deleted = 0 OR is_deleted IS NULL)";

  const { results } = await c.env.DB.prepare(query).all();

  const formatted = results.map((dbUser: any) => {
    let faceDescriptor = null;
    if (dbUser.face_descriptor) {
      try {
        faceDescriptor = JSON.parse(dbUser.face_descriptor);
      } catch (e) {}
    }
    return {
      uid: dbUser.uid,
      full_name: dbUser.full_name,
      email: dbUser.email,
      role: dbUser.role,
      phone: dbUser.phone,
      is_active: dbUser.is_active === 1,
      is_deleted: dbUser.is_deleted === 1,
      deleted_at: dbUser.deleted_at,
      deleted_by: dbUser.deleted_by,
      face_descriptor: faceDescriptor,
      photo_url: dbUser.photo_url,
      division: dbUser.division,
      division_label: dbUser.division_label,
      division_location_name: dbUser.division_location_name,
      created_at: dbUser.created_at,
      updated_at: dbUser.updated_at
    };
  });

  return c.json(formatted);
});

app.post('/api/teachers', authMiddleware, async (c) => {
  const { full_name, email, phone, face_descriptor, photo_url, password, division } = await c.req.json();
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden: Hanya admin yang dapat mendaftarkan guru baru' }, 403);
  }

  if (!full_name || !email) {
    return c.json({ error: 'Nama lengkap dan email wajib diisi' }, 400);
  }

  const cleanEmail = email.toLowerCase().trim();
  const existing = await c.env.DB.prepare('SELECT uid FROM users WHERE LOWER(email) = ? AND is_deleted = 0').bind(cleanEmail).first();
  if (existing) {
    return c.json({ error: 'Email ini sudah terdaftar' }, 400);
  }

  const uid = `guru_${Date.now()}`;
  const hashedPass = password ? await sha256(password) : await sha256('guru123'); // fallback password

  const div = division || 'sd';
  const labelMap: Record<string, string> = { tk: 'TK', sd: 'SD', smp: 'SMP', sma: 'SMA' };
  const locMap: Record<string, string> = {
    tk: 'TK Sekolah Alam Al-Karim',
    sd: 'SD Sekolah Alam Al-Karim',
    smp: 'SMP Sekolah Alam Al-Karim',
    sma: 'SMA Sekolah Alam Al-Karim'
  };

  const descriptorString = face_descriptor ? JSON.stringify(face_descriptor) : null;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO users (uid, full_name, email, password, role, phone, is_active, face_descriptor, photo_url, division, division_label, division_location_name, created_at, updated_at) 
     VALUES (?, ?, ?, ?, 'guru', ?, 1, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    uid,
    full_name,
    cleanEmail,
    hashedPass,
    phone || null,
    descriptorString,
    photo_url || null,
    div,
    labelMap[div] || 'SD',
    locMap[div] || 'SD Sekolah Alam Al-Karim',
    now,
    now
  ).run();

  return c.json({ uid, full_name, email: cleanEmail, role: 'guru', division: div, is_active: true });
});

app.put('/api/teachers/:uid', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const jwt = c.get('jwtPayload');
  
  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden: Hanya admin atau guru yang bersangkutan yang dapat mengubah data ini' }, 403);
  }

  const { full_name, phone, division } = await c.req.json();
  if (!full_name) {
    return c.json({ error: 'Nama lengkap wajib diisi' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first();
  if (!existing) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }

  const div = division || 'sd';
  const labelMap: Record<string, string> = { tk: 'TK', sd: 'SD', smp: 'SMP', sma: 'SMA' };
  const locMap: Record<string, string> = {
    tk: 'TK Sekolah Alam Al-Karim',
    sd: 'SD Sekolah Alam Al-Karim',
    smp: 'SMP Sekolah Alam Al-Karim',
    sma: 'SMA Sekolah Alam Al-Karim'
  };

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE users SET 
      full_name = ?, 
      phone = ?, 
      division = ?, 
      division_label = ?, 
      division_location_name = ?, 
      updated_at = ? 
     WHERE uid = ?`
  ).bind(
    full_name,
    phone || null,
    div,
    labelMap[div] || 'SD',
    locMap[div] || 'SD Sekolah Alam Al-Karim',
    now,
    uid
  ).run();

  return c.json({ success: true });
});

app.post('/api/teachers/status', authMiddleware, async (c) => {
  const { uid, is_active } = await c.req.json();
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'UPDATE users SET is_active = ?, updated_at = ? WHERE uid = ?'
  ).bind(is_active ? 1 : 0, now, uid).run();

  return c.json({ success: true });
});

app.post('/api/teachers/face-data', authMiddleware, async (c) => {
  const { uid, face_descriptor, photo_url } = await c.req.json();
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'UPDATE users SET face_descriptor = ?, photo_url = ?, updated_at = ? WHERE uid = ?'
  ).bind(JSON.stringify(face_descriptor), photo_url, now, uid).run();

  return c.json({ success: true });
});

app.post('/api/teachers/:uid/archive', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const teacher = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(uid).first();
  if (!teacher) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'UPDATE users SET is_deleted = 1, is_active = 0, deleted_at = ?, deleted_by = ?, updated_at = ? WHERE uid = ?'
  ).bind(now, jwt.uid, now, uid).run();

  // Insert audit log
  const logId = `log_${Date.now()}`;
  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, target_uid, target_name, performed_by, performed_at, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(
    logId,
    'archive_teacher',
    uid,
    teacher.full_name,
    jwt.uid,
    now,
    JSON.stringify({ email: teacher.email, division: teacher.division })
  ).run();

  return c.json({ success: true });
});

app.post('/api/teachers/:uid/restore', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const teacher = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(uid).first();
  if (!teacher) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'UPDATE users SET is_deleted = 0, is_active = 1, deleted_at = NULL, deleted_by = NULL, updated_at = ? WHERE uid = ?'
  ).bind(now, uid).run();

  // Insert audit log
  const logId = `log_${Date.now()}`;
  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, target_uid, target_name, performed_by, performed_at, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(
    logId,
    'restore_teacher',
    uid,
    teacher.full_name,
    jwt.uid,
    now,
    JSON.stringify({ email: teacher.email, division: teacher.division })
  ).run();

  return c.json({ success: true });
});

app.delete('/api/teachers/:uid', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const teacher = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(uid).first();
  if (!teacher) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }

  const now = new Date().toISOString();
  // Safe delete: set is_deleted = 1, is_active = 0, deleted_at = now, deleted_by = jwt.uid, updated_at = now
  await c.env.DB.prepare(
    'UPDATE users SET is_deleted = 1, is_active = 0, deleted_at = ?, deleted_by = ?, updated_at = ? WHERE uid = ?'
  ).bind(now, jwt.uid, now, uid).run();

  // Insert audit log
  const logId = `log_${Date.now()}`;
  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, target_uid, target_name, performed_by, performed_at, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(
    logId,
    'attempt_permanent_delete_teacher',
    uid,
    teacher.full_name,
    jwt.uid,
    now,
    JSON.stringify({ email: teacher.email, division: teacher.division, note: 'No Cloud Functions available, fallback to archive' })
  ).run();

  return c.json({ success: true });
});


// Scoring & Summary Helpers
function getWeekdaysInMonth(month: number, year: number): number {
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count > 0 ? count : 20;
}

function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

async function recomputeTeacherScoreAndSummary(db: D1Database, uid: string, month: string, year: number) {
  // Fetch teacher profile
  const teacher = await db.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first();
  if (!teacher) return;

  const prefix = `${year}-${month}`;
  
  // Fetch all attendance records for teacher in this month
  const { results: records } = await db.prepare(
    "SELECT * FROM attendance WHERE uid = ? AND date LIKE ?"
  ).bind(uid, `${prefix}%`).all();

  const totalWorkDays = getWeekdaysInMonth(parseInt(month), year);

  let tepatWaktuCount = 0;
  let terlambatCount = 0;
  let tidakHadirCount = 0;
  let izinCount = 0;
  let sakitCount = 0;
  let missingCheckOutCount = 0;

  const { dateStr: todayStr, timeStr: timeNowStr } = getJakartaDateTime();

  const daysInMonth = new Date(year, parseInt(month), 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dayDateStr = `${year}-${month}-${String(d).padStart(2, '0')}`;
    const dateObj = new Date(year, parseInt(month) - 1, d);
    const dayOfWeek = dateObj.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue; // Skip weekend

    if (dayDateStr > todayStr) continue; // Future

    const r = records.find((rec: any) => rec.date === dayDateStr);
    if (r) {
      if (r.status === 'tepat_waktu') tepatWaktuCount++;
      else if (r.status === 'terlambat') terlambatCount++;
      else if (r.status === 'tidak_hadir') tidakHadirCount++;
      else if (r.status === 'izin') izinCount++;
      else if (r.status === 'sakit') sakitCount++;

      // Check missing check-out
      if (r.check_in_time && !r.check_out_time && r.status !== 'tidak_hadir' && r.status !== 'izin' && r.status !== 'sakit') {
        const isToday = dayDateStr === todayStr;
        if (!isToday || (isToday && timeNowStr > '17:00')) {
          missingCheckOutCount++;
        }
      }
    } else {
      // Padded / missing
      const isPast = dayDateStr < todayStr;
      const isTodayAfterLimit = dayDateStr === todayStr && timeNowStr > '09:00';
      if (isPast || isTodayAfterLimit) {
        tidakHadirCount++;
      }
    }
  }

  let score = 100;
  score -= terlambatCount * 3;
  score -= tidakHadirCount * 8;
  score -= izinCount * 2;
  score -= sakitCount * 1;
  score -= missingCheckOutCount * 1;
  score = Math.max(1, Math.min(100, score));

  let predicate = 'Baik';
  if (score >= 90) predicate = 'Sangat Baik';
  else if (score >= 80) predicate = 'Baik';
  else if (score >= 70) predicate = 'Cukup';
  else if (score >= 60) predicate = 'Perlu Pembinaan';
  else predicate = 'Perhatian Khusus';

  const totalAttended = tepatWaktuCount + terlambatCount;
  const attendance_percentage = totalWorkDays > 0 ? Math.round((totalAttended / totalWorkDays) * 100) : 0;
  const punctuality_percentage = totalAttended > 0 ? Math.round((tepatWaktuCount / totalAttended) * 100) : 0;

  const scoreId = `${uid}_${year}_${month}`;
  const now = new Date().toISOString();

  // Insert/Replace in teacher_scores
  await db.prepare(
    `INSERT OR REPLACE INTO teacher_scores 
     (id, uid, full_name, division, division_label, month, year, total_work_days, total_tepat_waktu, total_terlambat, total_tidak_hadir, total_izin, total_sakit, total_check_out_missing, attendance_percentage, punctuality_percentage, score, predicate, notes, generated_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Generated automatically', ?, ?)`
  ).bind(
    scoreId,
    uid,
    teacher.full_name,
    teacher.division,
    teacher.division_label,
    month,
    year,
    totalWorkDays,
    tepatWaktuCount,
    terlambatCount,
    tidakHadirCount,
    izinCount,
    sakitCount,
    missingCheckOutCount,
    attendance_percentage,
    punctuality_percentage,
    score,
    predicate,
    now,
    now
  ).run();

  // Update monthly_summaries
  const rekapId = `${uid}_${year}_${month}`;
  await db.prepare(
    `INSERT OR REPLACE INTO monthly_summaries
     (rekapId, uid, month, year, total_hadir, total_terlambat, total_tidak_hadir, total_hari_kerja, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    rekapId,
    uid,
    month,
    year,
    tepatWaktuCount,
    terlambatCount,
    tidakHadirCount,
    records.length || 20,
    now,
    now
  ).run();
}

// Attendance Endpoints
app.get('/api/attendance/daily', authMiddleware, async (c) => {
  const date = c.req.query('date') || getJakartaDateTime().dateStr;
  const padding = c.req.query('padding') === 'true';
  const jwt = c.get('jwtPayload');

  let queryStr = 'SELECT * FROM attendance WHERE date = ?';
  let bindings: any[] = [date];

  if (jwt.role !== 'admin') {
    queryStr += ' AND uid = ?';
    bindings.push(jwt.uid);
  }

  const { results: rawRecords } = await c.env.DB.prepare(queryStr).bind(...bindings).all();

  if (!padding || jwt.role !== 'admin') {
    return c.json(rawRecords);
  }

  // Padding mode for admins: auto fill active teachers who haven't clocked in
  const { results: activeTeachers } = await c.env.DB.prepare(
    "SELECT * FROM users WHERE role = 'guru' AND is_active = 1 AND is_deleted = 0"
  ).all();

  const finalRecords: any[] = [...rawRecords];
  const todayStr = getJakartaDateTime().dateStr;
  const timeNowStr = getJakartaDateTime().timeStr;

  const isPastDate = date < todayStr;
  const isTodayAfterLimit = date === todayStr && timeNowStr > '09:00';

  activeTeachers.forEach((teacher: any) => {
    const exists = rawRecords.some((r: any) => r.uid === teacher.uid);
    if (!exists && (isPastDate || isTodayAfterLimit)) {
      finalRecords.push({
        id: `padded_${teacher.uid}_${date}`,
        uid: teacher.uid,
        date: date,
        status: 'tidak_hadir',
        notes: 'Tanpa keterangan (Sistem)',
        created_at: `${date}T09:01:00Z`,
        updated_at: `${date}T09:01:00Z`
      });
    }
  });

  return c.json(finalRecords);
});

app.post('/api/attendance/check-in', authMiddleware, async (c) => {
  const { uid, lat, lng, face_verified, is_within_area } = await c.req.json();
  const jwt = c.get('jwtPayload');
  
  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const { dateStr, timeStr } = getJakartaDateTime();
  const minutes = timeStringToMinutes(timeStr);
  const limitMinutes = timeStringToMinutes('07:30');
  const status = minutes < limitMinutes ? 'tepat_waktu' : 'terlambat';

  const teacher = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first();
  const division = teacher?.division || 'sd';
  const divisionLocationName = teacher?.division_location_name || 'SD Sekolah Alam Al-Karim';

  const attId = `${uid}_${dateStr}`;
  const now = new Date().toISOString();

  // Check if check-in already done
  const existing = await c.env.DB.prepare('SELECT id FROM attendance WHERE id = ?').bind(attId).first();
  if (existing) {
    return c.json({ error: 'Anda sudah melakukan Check-In hari ini.' }, 400);
  }

  const notes = face_verified && is_within_area ? 'Hadir Mandiri' : 'Butuh konfirmasi admin';

  await c.env.DB.prepare(
    `INSERT INTO attendance 
     (id, uid, date, division, location_name, check_in_time, lat_in, lng_in, face_verified_in, is_within_area, status, notes, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    attId,
    uid,
    dateStr,
    division,
    divisionLocationName,
    timeStr,
    lat,
    lng,
    face_verified ? 1 : 0,
    is_within_area ? 1 : 0,
    status,
    notes,
    now,
    now
  ).run();

  const [yearStr, monthStr] = dateStr.split('-');
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, monthStr, parseInt(yearStr));

  return c.json({ success: true, check_in_time: timeStr, status });
});

app.post('/api/attendance/check-out', authMiddleware, async (c) => {
  const { uid, lat, lng, face_verified, is_within_area } = await c.req.json();
  const jwt = c.get('jwtPayload');
  
  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const { dateStr, timeStr } = getJakartaDateTime();
  const attId = `${uid}_${dateStr}`;

  const existing = await c.env.DB.prepare('SELECT * FROM attendance WHERE id = ?').bind(attId).first();
  if (!existing) {
    return c.json({ error: 'Anda harus melakukan Check-In terlebih dahulu hari ini.' }, 400);
  }

  if (existing.check_out_time) {
    return c.json({ error: 'Anda sudah melakukan Check-Out hari ini.' }, 400);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE attendance SET 
     check_out_time = ?, 
     lat_out = ?, 
     lng_out = ?, 
     face_verified_out = ?, 
     is_within_area = ?, 
     updated_at = ? 
     WHERE id = ?`
  ).bind(
    timeStr,
    lat,
    lng,
    face_verified ? 1 : 0,
    (existing.is_within_area === 1 && is_within_area) ? 1 : 0,
    now,
    attId
  ).run();

  const [yearStr, monthStr] = dateStr.split('-');
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, monthStr, parseInt(yearStr));

  return c.json({ success: true, check_out_time: timeStr });
});

app.post('/api/attendance/modify', authMiddleware, async (c) => {
  const { id, uid, date, status, check_in_time, check_out_time, notes } = await c.req.json();
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const now = new Date().toISOString();
  const existing = await c.env.DB.prepare('SELECT id FROM attendance WHERE id = ?').bind(id).first();

  if (existing) {
    await c.env.DB.prepare(
      `UPDATE attendance SET 
       status = ?, 
       check_in_time = ?, 
       check_out_time = ?, 
       notes = ?, 
       modified_by_admin = 1, 
       modified_at = ?, 
       updated_at = ? 
       WHERE id = ?`
    ).bind(status, check_in_time || null, check_out_time || null, notes, now, now, id).run();
  } else {
    // Insert new manual adjust
    const teacher = await c.env.DB.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first();
    const division = teacher?.division || 'sd';
    const divisionLocationName = teacher?.division_location_name || 'SD Sekolah Alam Al-Karim';

    await c.env.DB.prepare(
      `INSERT INTO attendance 
       (id, uid, date, division, location_name, check_in_time, check_out_time, status, notes, modified_by_admin, modified_at, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).bind(id, uid, date, division, divisionLocationName, check_in_time || null, check_out_time || null, status, notes, now, now, now).run();
  }

  const [yearStr, monthStr] = date.split('-');
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, monthStr, parseInt(yearStr));

  return c.json({ success: true });
});

app.get('/api/attendance/history', authMiddleware, async (c) => {
  const uid = c.req.query('uid');
  const month = c.req.query('month');
  const yearStr = c.req.query('year');
  const jwt = c.get('jwtPayload');

  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  if (!uid || !month || !yearStr) {
    return c.json({ error: 'Missing query parameters' }, 400);
  }

  const prefix = `${yearStr}-${month}`;
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM attendance WHERE uid = ? AND date LIKE ? ORDER BY date DESC"
  ).bind(uid, `${prefix}%`).all();

  return c.json(results);
});

// Rekap Endpoints
app.get('/api/rekap/monthly', authMiddleware, async (c) => {
  const month = c.req.query('month');
  const yearStr = c.req.query('year');
  if (!month || !yearStr) {
    return c.json({ error: 'Month and year are required' }, 400);
  }

  const year = parseInt(yearStr);
  const prefix = `${year}-${month}`;

  // Get all active teachers
  const { results: teachers } = await c.env.DB.prepare(
    "SELECT * FROM users WHERE role = 'guru' AND is_active = 1 AND is_deleted = 0"
  ).all();

  // Get all attendance logs for that month
  const { results: allRecords } = await c.env.DB.prepare(
    "SELECT * FROM attendance WHERE date LIKE ?"
  ).bind(`${prefix}%`).all();

  // Get all scores for that month
  const { results: scores } = await c.env.DB.prepare(
    "SELECT * FROM teacher_scores WHERE month = ? AND year = ?"
  ).bind(month, year).all();

  const working_days = 20;

  const aggregated = teachers.map((teacher: any) => {
    const records = allRecords.filter((r: any) => r.uid === teacher.uid);
    const tepat_waktu = records.filter((r: any) => r.status === 'tepat_waktu').length;
    const terlambat = records.filter((r: any) => r.status === 'terlambat').length;
    const izin = records.filter((r: any) => r.status === 'izin').length;
    const sakit = records.filter((r: any) => r.status === 'sakit').length;
    const tidak_hadir = records.filter((r: any) => r.status === 'tidak_hadir').length;

    const presence_days = tepat_waktu + terlambat;
    const presence_percentage = working_days > 0 ? Math.round((presence_days / working_days) * 100) : 0;
    const on_time_percentage = presence_days > 0 ? Math.round((tepat_waktu / presence_days) * 100) : 0;

    const scoreDoc = scores.find((s: any) => s.uid === teacher.uid);

    return {
      rekapId: `${teacher.uid}_${year}_${month}`,
      uid: teacher.uid,
      full_name: teacher.full_name,
      email: teacher.email,
      division: teacher.division,
      division_label: teacher.division_label,
      month,
      year,
      working_days,
      tepat_waktu,
      terlambat,
      izin,
      sakit,
      tidak_hadir,
      presence_percentage,
      on_time_percentage,
      total_hadir: tepat_waktu,
      total_terlambat: terlambat,
      total_tidak_hadir: tidak_hadir,
      total_hari_kerja: working_days,
      score: scoreDoc ? scoreDoc.score : null,
      predicate: scoreDoc ? scoreDoc.predicate : null,
    };
  });

  return c.json(aggregated);
});

app.get('/api/rekap/scores', authMiddleware, async (c) => {
  const month = c.req.query('month');
  const yearStr = c.req.query('year');
  const uid = c.req.query('uid');

  if (!month || !yearStr) {
    if (uid) {
      // Get all scores for this teacher sorted by year desc, month desc
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM teacher_scores WHERE uid = ? ORDER BY year DESC, month DESC'
      ).bind(uid).all();
      return c.json(results || []);
    }
    return c.json({ error: 'Month and year are required' }, 400);
  }

  const year = parseInt(yearStr);
  
  if (uid) {
    // Single score
    const score = await c.env.DB.prepare(
      'SELECT * FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?'
    ).bind(uid, month, year).first();
    return c.json(score || null);
  } else {
    // All scores
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM teacher_scores WHERE month = ? AND year = ?'
    ).bind(month, year).all();
    return c.json(results || []);
  }
});

app.post('/api/rekap/generate-scores', authMiddleware, async (c) => {
  const { month, year, uid } = await c.req.json();
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  if (!month || !year) {
    return c.json({ error: 'Month and year are required' }, 400);
  }

  if (uid) {
    // Check if teacher exists first
    const teacher = await c.env.DB.prepare('SELECT uid FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first();
    if (!teacher) {
      return c.json({ error: 'Guru tidak ditemukan atau sudah dihapus' }, 404);
    }
    await recomputeTeacherScoreAndSummary(c.env.DB, uid, month, parseInt(year));
  } else {
    const { results: teachers } = await c.env.DB.prepare(
      "SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0"
    ).all();

    for (const t of teachers) {
      await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, month as string, parseInt(year as string));
    }
  }

  return c.json({ success: true });
});

// File Upload (Base64 data URL fallback)
app.post('/api/upload', authMiddleware, async (c) => {
  const formData = await c.req.formData();
  const file = formData.get('file') as unknown as File;
  
  if (!file) {
    return c.json({ error: 'Tidak ada file yang diunggah' }, 400);
  }

  const fileBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(fileBuffer);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64String = btoa(binary);
  const mimeType = file.type || 'image/jpeg';
  const dataUrl = `data:${mimeType};base64,${base64String}`;

  return c.json({ url: dataUrl });
});

// Serve images fallback (noop if R2 not bound)
app.get('/api/images/:key', async (c) => {
  if (!c.env.BUCKET) {
    return c.text('R2 Storage is not configured', 404);
  }
  const paramKey = c.req.param('key');
  const key = paramKey.replace(/_/g, '/');

  const object = await c.env.BUCKET.get(key);
  if (!object) {
    return c.text('Image not found', 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000');

  return new Response(object.body, {
    headers,
  });
});

export default app;
