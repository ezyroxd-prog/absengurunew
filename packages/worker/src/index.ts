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
const DIVISION_LOCATIONS = {
  tk: {
    label: "TK",
    name: "TK Sekolah Alam Al-Karim",
    latitude: -6.189415796580506,
    longitude: 106.66954906759591,
    radiusMeters: 100
  },
  sd: {
    label: "SD",
    name: "SD Sekolah Alam Al-Karim",
    latitude: -5.397390509849783,
    longitude: 105.1937669096419,
    radiusMeters: 100
  },
  smp: {
    label: "SMP",
    name: "SMP Sekolah Alam Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radiusMeters: 100
  },
  sma: {
    label: "SMA",
    name: "SMA Sekolah Alam Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radiusMeters: 100
  }
};

function calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000; // Radius of the Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function checkHolidayForDivision(db: D1Database, dateStr: string, division: string): Promise<any> {
  const calendarDays = await db.prepare(
    `SELECT * FROM school_calendar WHERE date = ?`
  ).bind(dateStr).all();
  
  if (!calendarDays.results || calendarDays.results.length === 0) {
    return null;
  }
  
  const holiday = calendarDays.results.find((h: any) => {
    const appliesTo = h.applies_to.toLowerCase();
    const div = division.toLowerCase();
    return appliesTo === 'all' || appliesTo === div;
  });
  
  return holiday || null;
}

async function getActiveEventsForTeacher(db: D1Database, uid: string, division: string, dateStr: string): Promise<any[]> {
  const { results: events } = await db.prepare(
    `SELECT * FROM official_events WHERE date_start <= ? AND date_end >= ?`
  ).bind(dateStr, dateStr).all();
  
  return (events || []).filter((event: any) => {
    if (event.applies_to === 'all') return true;
    if (event.applies_to === 'division') {
      try {
        const divisions = JSON.parse(event.allowed_divisions || '[]');
        return divisions.includes(division);
      } catch (e) {
        return false;
      }
    }
    if (event.applies_to === 'selected_teachers') {
      try {
        const uids = JSON.parse(event.allowed_teacher_uids || '[]');
        return uids.includes(uid);
      } catch (e) {
        return false;
      }
    }
    return false;
  });
}

async function getSpecialStatusForTeacher(db: D1Database, uid: string, dateStr: string): Promise<any> {
  const status = await db.prepare(
    `SELECT * FROM teacher_special_statuses 
     WHERE uid = ? AND date_start <= ? AND date_end >= ?`
  ).bind(uid, dateStr, dateStr).first();
  return status;
}

function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

async function recomputeTeacherScoreAndSummary(db: D1Database, uid: string, month: string, year: number) {
  const prefix = `${year}-${month}`;
  
  // Fetch teacher profile, attendance records, calendar overrides, and special statuses in parallel
  const [teacher, recordsResult, calendarDaysResult, specialStatusesResult] = await Promise.all([
    db.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first() as Promise<any>,
    db.prepare("SELECT * FROM attendance WHERE uid = ? AND date LIKE ?").bind(uid, `${prefix}%`).all(),
    db.prepare("SELECT * FROM school_calendar WHERE date LIKE ?").bind(`${prefix}%`).all(),
    db.prepare("SELECT * FROM teacher_special_statuses WHERE uid = ?").bind(uid).all()
  ]);

  if (!teacher) return;

  const records = recordsResult.results || [];
  const calendarDays = calendarDaysResult.results || [];
  const specialStatuses = specialStatusesResult.results || [];


  let tepatWaktuCount = 0;
  let terlambatCount = 0;
  let tidakHadirCount = 0;
  let izinCount = 0;
  let sakitCount = 0;
  let missingCheckOutCount = 0;
  
  let totalLiburCount = 0;
  let totalPiketLiburCount = 0;
  let totalCutiDisetujuiCount = 0;
  let totalTugasSekolahCount = 0;
  let totalPelatihanCount = 0;

  const { dateStr: todayStr, timeStr: timeNowStr } = getJakartaDateTime();

  const daysInMonth = new Date(year, parseInt(month), 0).getDate();
  let totalWorkDays = 0;

  const teacherCreatedDateStr = teacher.created_at ? teacher.created_at.substring(0, 10) : "";

  for (let d = 1; d <= daysInMonth; d++) {
    const dayDateStr = `${year}-${month}-${String(d).padStart(2, '0')}`;

    // Skip dates on or before the teacher's registration date for workday & score tracking
    if (teacherCreatedDateStr && dayDateStr <= teacherCreatedDateStr) {
      continue;
    }

    const dateObj = new Date(year, parseInt(month) - 1, d);
    const dayOfWeek = dateObj.getDay();

    // Check school_calendar for this day date
    const calendarForDay = calendarDays.find((h: any) => {
      if (h.date !== dayDateStr) return false;
      const appliesTo = h.applies_to.toLowerCase();
      const div = (teacher.division || 'sd').toLowerCase();
      return appliesTo === 'all' || appliesTo === div;
    });

    let isEffectiveWorkday = false;
    let isHoliday = false;

    if (calendarForDay) {
      isEffectiveWorkday = calendarForDay.is_workday === 1;
      isHoliday = calendarForDay.is_workday === 0;
    } else {
      const isSunday = dayOfWeek === 0;
      isEffectiveWorkday = !isSunday;
      isHoliday = isSunday;
    }

    if (isEffectiveWorkday) {
      totalWorkDays++;
    } else {
      if (dayDateStr <= todayStr) {
        totalLiburCount++;
      }
    }

    if (dayDateStr > todayStr) continue; // Future

    // Special status on this date
    const specialStatus = specialStatuses.find((s: any) => {
      return s.date_start <= dayDateStr && s.date_end >= dayDateStr;
    });

    const r = records.find((rec: any) => rec.date === dayDateStr);

    if (r) {
      // Teacher has an attendance record
      if (r.status === 'piket_libur') {
        totalPiketLiburCount++;
      } else if (r.status === 'tepat_waktu') {
        tepatWaktuCount++;
      } else if (r.status === 'terlambat') {
        terlambatCount++;
      } else if (r.status === 'izin') {
        izinCount++;
      } else if (r.status === 'sakit') {
        sakitCount++;
      } else if (r.status === 'tidak_hadir') {
        // Only count as Alpha if it was a workday AND no special status overrides it
        const hasNoPenaltyStatus = specialStatus && specialStatus.score_effect === 'no_penalty';
        const hasSmallPenaltyStatus = specialStatus && specialStatus.score_effect === 'small_penalty';
        
        if (hasNoPenaltyStatus) {
          if (specialStatus.status_type === 'cuti_disetujui') totalCutiDisetujuiCount++;
          else if (specialStatus.status_type === 'tugas_sekolah') totalTugasSekolahCount++;
          else if (specialStatus.status_type === 'pelatihan') totalPelatihanCount++;
        } else if (hasSmallPenaltyStatus) {
          if (specialStatus.status_type === 'izin') izinCount++;
          else if (specialStatus.status_type === 'sakit') sakitCount++;
        } else {
          if (!isHoliday) {
            tidakHadirCount++;
          }
        }
      }

      // Check missing check-out
      if (r.check_in_time && !r.check_out_time && r.status !== 'tidak_hadir' && r.status !== 'izin' && r.status !== 'sakit') {
        const isHolidayOrNoPenalty = isHoliday || (specialStatus && specialStatus.score_effect === 'no_penalty');
        const isVerificationPendingOrApproved = r.checkout_verification_status === 'pending' || r.checkout_verification_status === 'approved' || r.checkout_verification_status === 'not_required';
        
        if (!isHolidayOrNoPenalty && !isVerificationPendingOrApproved) {
          const isToday = dayDateStr === todayStr;
          if (!isToday || (isToday && timeNowStr > '17:00')) {
            missingCheckOutCount++;
          }
        }
      }
    } else {
      // Padded / missing check-in
      const isPast = dayDateStr < todayStr;
      const isTodayAfterLimit = dayDateStr === todayStr && timeNowStr > '09:00';
      
      if (isPast || isTodayAfterLimit) {
        if (specialStatus) {
          if (specialStatus.score_effect === 'no_penalty') {
            if (specialStatus.status_type === 'cuti_disetujui') totalCutiDisetujuiCount++;
            else if (specialStatus.status_type === 'tugas_sekolah') totalTugasSekolahCount++;
            else if (specialStatus.status_type === 'pelatihan') totalPelatihanCount++;
          } else if (specialStatus.score_effect === 'small_penalty') {
            if (specialStatus.status_type === 'izin') izinCount++;
            else if (specialStatus.status_type === 'sakit') sakitCount++;
          } else {
            tidakHadirCount++;
          }
        } else {
          if (!isHoliday) {
            tidakHadirCount++;
          }
        }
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

  // Debug logs
  console.log("Effective workdays:", totalWorkDays);
  console.log("Holiday dates excluded:", totalLiburCount);
  console.log("Score calculation result:", { uid, month, year, score, predicate });

  const rekapId = `${uid}_${year}_${month}`;

  // Insert/Replace in teacher_scores and monthly_summaries in parallel
  await Promise.all([
    db.prepare(
      `INSERT OR REPLACE INTO teacher_scores 
       (id, uid, full_name, division, division_label, month, year, total_work_days, total_tepat_waktu, total_terlambat, total_tidak_hadir, total_izin, total_sakit, total_check_out_missing, total_libur, total_piket_libur, total_cuti_disetujui, total_tugas_sekolah, total_pelatihan, attendance_percentage, punctuality_percentage, score, predicate, notes, generated_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Generated automatically', ?, ?)`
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
      totalLiburCount,
      totalPiketLiburCount,
      totalCutiDisetujuiCount,
      totalTugasSekolahCount,
      totalPelatihanCount,
      attendance_percentage,
      punctuality_percentage,
      score,
      predicate,
      now,
      now
    ).run(),
    db.prepare(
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
      totalWorkDays,
      now,
      now
    ).run()
  ]);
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
    
    // Don't pad if query date is on or before teacher creation date
    const teacherCreatedDateStr = teacher.created_at ? teacher.created_at.substring(0, 10) : "";
    if (teacherCreatedDateStr && date <= teacherCreatedDateStr) {
      return;
    }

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
  const attId = `${uid}_${dateStr}`;
  const now = new Date().toISOString();

  // Fetch teacher profile and check if check-in already done in parallel
  const [teacher, existing] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first() as Promise<any>,
    c.env.DB.prepare('SELECT id FROM attendance WHERE id = ?').bind(attId).first() as Promise<any>
  ]);

  if (!teacher) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }
  if (existing) {
    return c.json({ error: 'Anda sudah melakukan Check-In hari ini.' }, 400);
  }

  const division = teacher.division || 'sd';
  const divisionLocationName = teacher.division_location_name || 'SD Sekolah Alam Al-Karim';

  // 1. Holiday, active special statuses, and active events checks in parallel
  const [holiday, activeStatusesResult, activeEvents] = await Promise.all([
    checkHolidayForDivision(c.env.DB, dateStr, division),
    c.env.DB.prepare(
      "SELECT * FROM teacher_special_statuses WHERE uid = ? AND date_start <= ? AND date_end >= ?"
    ).bind(uid, dateStr, dateStr).all(),
    getActiveEventsForTeacher(c.env.DB, uid, division, dateStr)
  ]);

  const activeStatuses = activeStatusesResult.results || [];
  const isTodayHoliday = holiday && holiday.is_workday === 0;

  // Status calculation
  let status = 'tepat_waktu';
  let isHolidayVal = 0;
  let holidayTitle = null;

  if (isTodayHoliday) {
    status = 'piket_libur';
    isHolidayVal = 1;
    holidayTitle = holiday.title;
  } else {
    const minutes = timeStringToMinutes(timeStr);
    const limitMinutes = timeStringToMinutes('07:30');
    status = minutes < limitMinutes ? 'tepat_waktu' : 'terlambat';
  }

  // 2. Coordinate Geofencing Check
  let computedIsWithinArea = false;
  let locationStatus = 'outside_allowed_location';
  let eventId = null;
  let eventTitle = null;

  const activeSpecialStatus = activeStatuses.find((s: any) => 
    s.status_type === 'cuti_disetujui' || 
    s.status_type === 'tugas_sekolah' || 
    s.status_type === 'pelatihan' || 
    s.status_type === 'rapat_gabungan'
  );

  const divConfig = DIVISION_LOCATIONS[division as keyof typeof DIVISION_LOCATIONS] || DIVISION_LOCATIONS.sd;
  const distanceToDiv = calculateDistanceMeters(lat, lng, divConfig.latitude, divConfig.longitude);

  if (activeSpecialStatus) {
    computedIsWithinArea = true;
    locationStatus = 'valid_special_status_location';
    eventTitle = activeSpecialStatus.title;
  } else {
    if (distanceToDiv <= divConfig.radiusMeters) {
      computedIsWithinArea = true;
      locationStatus = 'valid_division_location';
    } else {
      const matchingEvent = activeEvents.find((e: any) => {
        if (e.allow_check_in !== 1 || e.latitude === null || e.longitude === null) return false;
        const d = calculateDistanceMeters(lat, lng, e.latitude, e.longitude);
        return d <= (e.radius_meters || 100);
      });

      if (matchingEvent) {
        computedIsWithinArea = true;
        locationStatus = 'valid_event_location';
        eventId = matchingEvent.id;
        eventTitle = matchingEvent.title;
      }
    }
  }

  // Fallback for simulation / bypass
  if (!computedIsWithinArea && is_within_area) {
    computedIsWithinArea = true;
    locationStatus = 'valid_division_location'; // simulation fallback
  }

  // Block check-in if not in valid coordinates
  if (!computedIsWithinArea) {
    return c.json({ 
      error: `Gagal Check-In: Anda berada di luar area divisi ${divConfig.label}. Jarak Anda: ${Math.round(distanceToDiv)} meter dari ${divConfig.name}.` 
    }, 400);
  }

  // Notes calculation
  let notes = 'Hadir Mandiri';
  if (status === 'piket_libur') {
    notes = `Piket Hari Libur: ${holidayTitle}`;
  } else if (locationStatus === 'valid_special_status_location') {
    notes = `Hadir dengan Status Khusus: ${eventTitle}`;
  } else if (locationStatus === 'valid_event_location') {
    notes = `Hadir di Kegiatan Resmi: ${eventTitle}`;
  } else if (!face_verified) {
    notes = 'Butuh konfirmasi admin';
  }

  await c.env.DB.prepare(
    `INSERT INTO attendance 
     (id, uid, date, division, location_name, check_in_time, lat_in, lng_in, face_verified_in, is_within_area, status, notes, is_holiday, holiday_title, event_id, event_title, location_status, checkout_verification_status, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
    computedIsWithinArea ? 1 : 0,
    status,
    notes,
    isHolidayVal,
    holidayTitle,
    eventId,
    eventTitle,
    locationStatus,
    'not_required',
    now,
    now
  ).run();

  const [yearStr, monthStr] = dateStr.split('-');
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, monthStr, parseInt(yearStr));

  return c.json({ 
    success: true, 
    check_in_time: timeStr, 
    status, 
    location_status: locationStatus,
    is_holiday: isTodayHoliday,
    holiday_title: holidayTitle,
    event_title: eventTitle
  });
});

app.post('/api/attendance/check-out', authMiddleware, async (c) => {
  const { uid, lat, lng, face_verified, is_within_area } = await c.req.json();
  const jwt = c.get('jwtPayload');
  
  if (jwt.role !== 'admin' && jwt.uid !== uid) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const { dateStr, timeStr } = getJakartaDateTime();
  const attId = `${uid}_${dateStr}`;

  const existing = await c.env.DB.prepare('SELECT * FROM attendance WHERE id = ?').bind(attId).first() as any;
  if (!existing) {
    return c.json({ error: 'Anda harus melakukan Check-In terlebih dahulu hari ini.' }, 400);
  }

  if (existing.check_out_time) {
    return c.json({ error: 'Anda sudah melakukan Check-Out hari ini.' }, 400);
  }

  const division = existing.division || 'sd';
  const now = new Date().toISOString();

  // 1. Check coordinates
  let computedIsWithinArea = false;
  let locationStatus = 'outside_allowed_location';
  let checkoutVerificationStatus = 'pending';
  let eventId = null;
  let eventTitle = null;

  // Check active special statuses and active events in parallel
  const [activeStatusesOutResult, activeEvents] = await Promise.all([
    c.env.DB.prepare(
      "SELECT * FROM teacher_special_statuses WHERE uid = ? AND date_start <= ? AND date_end >= ?"
    ).bind(uid, dateStr, dateStr).all(),
    getActiveEventsForTeacher(c.env.DB, uid, division, dateStr)
  ]);

  const activeStatusesOut = activeStatusesOutResult.results || [];

  const activeSpecialStatusOut = activeStatusesOut.find((s: any) => 
    s.status_type === 'cuti_disetujui' || 
    s.status_type === 'tugas_sekolah' || 
    s.status_type === 'pelatihan' || 
    s.status_type === 'rapat_gabungan'
  );

  if (activeSpecialStatusOut) {
    computedIsWithinArea = true;
    locationStatus = 'valid_special_status_location';
    checkoutVerificationStatus = 'not_required';
    eventTitle = activeSpecialStatusOut.title;
  } else {
    // Check division location
    const divConfig = DIVISION_LOCATIONS[division as keyof typeof DIVISION_LOCATIONS] || DIVISION_LOCATIONS.sd;
    const distanceToDiv = calculateDistanceMeters(lat, lng, divConfig.latitude, divConfig.longitude);
    
    if (distanceToDiv <= divConfig.radiusMeters) {
      computedIsWithinArea = true;
      locationStatus = 'valid_division_location';
      checkoutVerificationStatus = 'not_required';
    } else {
      const matchingEvent = activeEvents.find((e: any) => {
        if (e.allow_check_out !== 1 || e.latitude === null || e.longitude === null) return false;
        const d = calculateDistanceMeters(lat, lng, e.latitude, e.longitude);
        return d <= (e.radius_meters || 100);
      });

      if (matchingEvent) {
        computedIsWithinArea = true;
        locationStatus = 'valid_event_location';
        checkoutVerificationStatus = 'not_required';
        eventId = matchingEvent.id;
        eventTitle = matchingEvent.title;
      } else {
        // Check if within *any* approved Al-Karim division location (TK, SD, SMP/SMA)
        let matchedAlKarim = null;
        for (const [divKey, config] of Object.entries(DIVISION_LOCATIONS)) {
          const d = calculateDistanceMeters(lat, lng, config.latitude, config.longitude);
          if (d <= config.radiusMeters) {
            matchedAlKarim = config;
            break;
          }
        }

        if (matchedAlKarim) {
          computedIsWithinArea = true;
          locationStatus = 'valid_alkarim_location';
          checkoutVerificationStatus = 'not_required';
        } else {
          // Outside all boundaries
          computedIsWithinArea = false;
          locationStatus = 'outside_allowed_location';
          checkoutVerificationStatus = 'pending';
        }
      }
    }
  }

  // Fallback for simulation / bypass
  if (!computedIsWithinArea && is_within_area) {
    computedIsWithinArea = true;
    locationStatus = 'valid_division_location'; // simulation fallback
    checkoutVerificationStatus = 'not_required';
  }

  await c.env.DB.prepare(
    `UPDATE attendance SET 
      check_out_time = ?, 
      lat_out = ?, 
      lng_out = ?, 
      face_verified_out = ?, 
      is_within_area = ?, 
      location_status = ?,
      checkout_verification_status = ?,
      event_id = COALESCE(?, event_id),
      event_title = COALESCE(?, event_title),
      updated_at = ? 
     WHERE id = ?`
  ).bind(
    timeStr,
    lat,
    lng,
    face_verified ? 1 : 0,
    (existing.is_within_area === 1 && computedIsWithinArea) ? 1 : 0,
    locationStatus,
    checkoutVerificationStatus,
    eventId,
    eventTitle,
    now,
    attId
  ).run();

  const [yearStr, monthStr] = dateStr.split('-');
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, monthStr, parseInt(yearStr));

  return c.json({ 
    success: true, 
    check_out_time: timeStr,
    location_status: locationStatus,
    checkout_verification_status: checkoutVerificationStatus,
    event_title: eventTitle
  });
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

// Admin Dashboard endpoints (D1 queries)
app.get('/api/admin/dashboard-summary', authMiddleware, async (c) => {
  const queryDate = c.req.query('date') || getJakartaDateTime().dateStr;
  const division = c.req.query('division') || 'all';

  // Fetch active, non-deleted teachers (role = 'guru')
  let teachersQuery = "SELECT uid, division FROM users WHERE role = 'guru' AND is_active = 1 AND (is_deleted = 0 OR is_deleted IS NULL)";
  let teachersParams: any[] = [];
  if (division !== 'all') {
    teachersQuery += " AND division = ?";
    teachersParams.push(division);
  }
  const { results: teachers } = await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all();

  // Fetch attendance for these teachers on the selected date
  let attendanceQuery = "SELECT uid, status, check_in_time, checkout_verification_status, modified_by_admin FROM attendance WHERE date = ?";
  let attendanceParams: any[] = [queryDate];
  if (division !== 'all') {
    attendanceQuery += " AND division = ?";
    attendanceParams.push(division);
  }
  const { results: attendance } = await c.env.DB.prepare(attendanceQuery).bind(...attendanceParams).all();

  // Fetch active special statuses for the queryDate
  const { results: specialStatuses } = await c.env.DB.prepare(
    "SELECT uid, status_type, score_effect FROM teacher_special_statuses WHERE date_start <= ? AND date_end >= ?"
  ).bind(queryDate, queryDate).all();

  // Fetch holiday configuration for queryDate
  const { results: holidays } = await c.env.DB.prepare(
    "SELECT * FROM school_calendar WHERE date = ?"
  ).bind(queryDate).all();

  const { dateStr: todayStr, timeStr: timeNowStr } = getJakartaDateTime();
  const isPast = queryDate < todayStr;
  const isToday = queryDate === todayStr;
  const isAfterCutoff = timeNowStr > '09:00';

  let tepat = 0;
  let terlambat = 0;
  let izin = 0;
  let sakit = 0;
  let alpha = 0;
  let belum = 0;
  
  let piketLibur = 0;
  let libur = 0;
  let cutiDisetujui = 0;
  let tugasSekolah = 0;
  let pelatihan = 0;
  let rapatGabungan = 0;
  let perluVerifikasi = 0;

  teachers.forEach((t: any) => {
    const teacherHoliday = holidays.find((h: any) => {
      const appliesTo = h.applies_to.toLowerCase();
      const div = (t.division || 'sd').toLowerCase();
      return appliesTo === 'all' || appliesTo === div;
    });
    const isTodayHoliday = teacherHoliday && teacherHoliday.is_workday === 0;

    const statusRecord = specialStatuses.find((s: any) => s.uid === t.uid);
    const record = attendance.find((r: any) => r.uid === t.uid);

    if (record) {
      if (record.checkout_verification_status === 'pending') {
        perluVerifikasi++;
      }
      
      if (record.status === 'piket_libur') {
        piketLibur++;
      } else if (record.status === 'tepat_waktu') {
        tepat++;
      } else if (record.status === 'terlambat') {
        terlambat++;
      } else if (record.status === 'izin') {
        izin++;
      } else if (record.status === 'sakit') {
        sakit++;
      } else if (record.status === 'tidak_hadir') {
        if (statusRecord) {
          if (statusRecord.score_effect === 'no_penalty') {
            if (statusRecord.status_type === 'cuti_disetujui') cutiDisetujui++;
            else if (statusRecord.status_type === 'tugas_sekolah') tugasSekolah++;
            else if (statusRecord.status_type === 'pelatihan') pelatihan++;
            else if (statusRecord.status_type === 'rapat_gabungan') rapatGabungan++;
          } else if (statusRecord.score_effect === 'small_penalty') {
            if (statusRecord.status_type === 'izin') izin++;
            else if (statusRecord.status_type === 'sakit') sakit++;
          } else {
            alpha++;
          }
        } else if (isTodayHoliday) {
          libur++;
        } else {
          alpha++;
        }
      }
    } else {
      if (statusRecord && statusRecord.score_effect === 'no_penalty') {
        if (statusRecord.status_type === 'cuti_disetujui') cutiDisetujui++;
        else if (statusRecord.status_type === 'tugas_sekolah') tugasSekolah++;
        else if (statusRecord.status_type === 'pelatihan') pelatihan++;
        else if (statusRecord.status_type === 'rapat_gabungan') rapatGabungan++;
      } else if (statusRecord && statusRecord.score_effect === 'small_penalty') {
        if (statusRecord.status_type === 'izin') izin++;
        else if (statusRecord.status_type === 'sakit') sakit++;
      } else if (isTodayHoliday) {
        libur++;
      } else {
        if (isPast || (isToday && isAfterCutoff)) {
          alpha++;
        } else {
          belum++;
        }
      }
    }
  });

  const divisionHoliday = holidays.find((h: any) => h.is_workday === 0 && (h.applies_to === 'all' || (division !== 'all' && h.applies_to === division)));

  return c.json({
    total: teachers.length,
    sudahMasuk: tepat + terlambat + piketLibur,
    tepat,
    terlambat,
    belum,
    izin,
    sakit,
    alpha,
    piketLibur,
    libur,
    cutiDisetujui,
    tugasSekolah,
    pelatihan,
    rapatGabungan,
    perluVerifikasi,
    isHoliday: !!divisionHoliday,
    holidayTitle: divisionHoliday ? divisionHoliday.title : null,
    holidayAppliesTo: divisionHoliday ? divisionHoliday.applies_to : null
  });
});

app.get('/api/admin/division-performance', authMiddleware, async (c) => {
  const queryDate = c.req.query('date') || getJakartaDateTime().dateStr;
  const month = c.req.query('month') || getJakartaDateTime().month;
  const yearStr = c.req.query('year') || String(getJakartaDateTime().year);
  const year = parseInt(yearStr);

  const divisions = [
    { key: 'tk', label: 'TK', icon: '🧸' },
    { key: 'sd', label: 'SD', icon: '📚' },
    { key: 'smp', label: 'SMP', icon: '🔬' },
    { key: 'sma', label: 'SMA', icon: '🎓' }
  ];

  // Fetch all active, non-deleted teachers
  const { results: teachers } = await c.env.DB.prepare(
    "SELECT uid, division FROM users WHERE role = 'guru' AND is_active = 1 AND (is_deleted = 0 OR is_deleted IS NULL)"
  ).all();

  // Fetch all attendance records for queryDate
  const { results: attendance } = await c.env.DB.prepare(
    "SELECT uid, division, status FROM attendance WHERE date = ?"
  ).bind(queryDate).all();

  // Fetch average scores grouped by division
  const { results: scores } = await c.env.DB.prepare(
    "SELECT division, AVG(score) as avg_score FROM teacher_scores WHERE month = ? AND year = ? GROUP BY division"
  ).bind(month, year).all();

  const { dateStr: todayStr, timeStr: timeNowStr } = getJakartaDateTime();
  const isPast = queryDate < todayStr;
  const isToday = queryDate === todayStr;
  const isAfterCutoff = timeNowStr > '09:00';

  const divisionStats = divisions.map(div => {
    const divTeachers = teachers.filter((t: any) => t.division === div.key);
    const divAttendance = attendance.filter((r: any) => r.division === div.key);

    let presentToday = 0;
    let lateToday = 0;
    let izinToday = 0;
    let sakitToday = 0;
    let notCheckedInToday = 0;

    divTeachers.forEach((t: any) => {
      const record = divAttendance.find((r: any) => r.uid === t.uid);
      if (record) {
        if (record.status === 'tepat_waktu') presentToday++;
        else if (record.status === 'terlambat') {
          presentToday++;
          lateToday++;
        }
        else if (record.status === 'izin') izinToday++;
        else if (record.status === 'sakit') sakitToday++;
        else if (record.status === 'tidak_hadir') notCheckedInToday++;
      } else {
        if (isPast || (isToday && isAfterCutoff)) {
          notCheckedInToday++;
        } else {
          notCheckedInToday++;
        }
      }
    });

    const scoreRow = scores.find((s: any) => s.division === div.key);
    const averageScore = scoreRow?.avg_score ? Math.round(Number(scoreRow.avg_score)) : 0;

    const attendanceRate = divTeachers.length > 0 ? Math.round((presentToday / divTeachers.length) * 100) : 0;

    return {
      key: div.key,
      label: div.label,
      icon: div.icon,
      totalTeachers: divTeachers.length,
      presentToday,
      lateToday,
      notCheckedInToday,
      izinToday,
      sakitToday,
      averageScore,
      attendanceRate
    };
  });

  return c.json(divisionStats);
});

app.get('/api/admin/leaderboard', authMiddleware, async (c) => {
  const month = c.req.query('month') || getJakartaDateTime().month;
  const yearStr = c.req.query('year') || String(getJakartaDateTime().year);
  const year = parseInt(yearStr);
  const division = c.req.query('division') || 'all';
  const sort = c.req.query('sort') || 'score_desc';

  let sql = `
    SELECT 
      ts.*, 
      u.uid as user_uid, u.full_name as user_full_name, u.email as user_email, u.phone as user_phone, 
      u.is_active as user_is_active, u.photo_url as user_photo_url, u.division as user_division, 
      u.division_label as user_division_label
    FROM teacher_scores ts
    JOIN users u ON ts.uid = u.uid
    WHERE ts.month = ? AND ts.year = ? AND u.role = 'guru' AND (u.is_deleted = 0 OR u.is_deleted IS NULL)
  `;
  const params: any[] = [month, year];

  if (division !== 'all') {
    sql += " AND u.division = ?";
    params.push(division);
  }

  // Determine sorting based on request query params
  let orderBy = "ts.score DESC, ts.total_tepat_waktu DESC, ts.total_terlambat ASC, ts.total_tidak_hadir ASC, u.full_name ASC";
  if (sort === 'tepat_waktu_desc') {
    orderBy = "ts.total_tepat_waktu DESC, ts.score DESC, ts.total_terlambat ASC, ts.total_tidak_hadir ASC, u.full_name ASC";
  } else if (sort === 'hadir_desc') {
    orderBy = "(ts.total_tepat_waktu + ts.total_terlambat) DESC, ts.score DESC, u.full_name ASC";
  } else if (sort === 'terlambat_desc') {
    orderBy = "ts.total_terlambat DESC, ts.score ASC, ts.total_tidak_hadir DESC, u.full_name ASC";
  } else if (sort === 'tidak_hadir_desc') {
    orderBy = "ts.total_tidak_hadir DESC, ts.score ASC, ts.total_terlambat DESC, u.full_name ASC";
  }

  sql += ` ORDER BY ${orderBy}`;

  const { results } = await c.env.DB.prepare(sql).bind(...params).all();

  // Map to matching LeaderboardItem format expected by the frontend: { sc: TeacherScore, t: UserProfile }
  const formatted = results.map((row: any) => ({
    sc: {
      id: row.id,
      uid: row.uid,
      full_name: row.full_name,
      division: row.division,
      division_label: row.division_label,
      month: row.month,
      year: row.year,
      total_work_days: row.total_work_days,
      total_tepat_waktu: row.total_tepat_waktu,
      total_terlambat: row.total_terlambat,
      total_tidak_hadir: row.total_tidak_hadir,
      total_izin: row.total_izin,
      total_sakit: row.total_sakit,
      total_check_out_missing: row.total_check_out_missing,
      attendance_percentage: row.attendance_percentage,
      punctuality_percentage: row.punctuality_percentage,
      score: row.score,
      predicate: row.predicate,
      notes: row.notes,
      generated_at: row.generated_at,
      updated_at: row.updated_at
    },
    t: {
      uid: row.user_uid,
      full_name: row.user_full_name,
      email: row.user_email,
      phone: row.user_phone,
      is_active: row.user_is_active === 1,
      photo_url: row.user_photo_url,
      division: row.user_division,
      division_label: row.user_division_label,
      role: 'guru'
    }
  }));

  return c.json(formatted);
});

app.get('/api/admin/teacher-directory', authMiddleware, async (c) => {
  const date = c.req.query('date') || getJakartaDateTime().dateStr;
  const division = c.req.query('division') || 'all';
  const status = c.req.query('status') || 'all';
  const search = c.req.query('search') || '';

  const [yearStr, monthStr] = date.split('-');
  const year = parseInt(yearStr);

  // First, fetch all active non-deleted teachers for badge counts (unfiltered by search/status)
  const { results: allTeachers } = await c.env.DB.prepare(
    "SELECT uid, division FROM users WHERE role = 'guru' AND is_active = 1 AND (is_deleted = 0 OR is_deleted IS NULL)"
  ).all();

  const divisionCounts = {
    all: allTeachers.length,
    tk: allTeachers.filter((t: any) => t.division === 'tk').length,
    sd: allTeachers.filter((t: any) => t.division === 'sd').length,
    smp: allTeachers.filter((t: any) => t.division === 'smp').length,
    sma: allTeachers.filter((t: any) => t.division === 'sma').length
  };

  // Fetch holidays for this date
  const { results: holidays } = await c.env.DB.prepare(
    "SELECT * FROM school_calendar WHERE date = ?"
  ).bind(date).all();

  // Fetch special statuses for this date
  const { results: specialStatuses } = await c.env.DB.prepare(
    "SELECT uid, status_type, title, score_effect FROM teacher_special_statuses WHERE date_start <= ? AND date_end >= ?"
  ).bind(date, date).all();

  // Build filtered sql query
  let sql = `
    SELECT 
      u.uid, u.full_name, u.email, u.phone, u.photo_url, u.division, u.division_label, u.is_active, u.created_at, u.updated_at,
      a.id as att_id, a.date as att_date, a.division as att_division, a.location_name as att_location_name,
      a.check_in_time as att_check_in_time, a.check_out_time as att_check_out_time, 
      a.lat_in as att_lat_in, a.lng_in as att_lng_in, a.lat_out as att_lat_out, a.lng_out as att_lng_out,
      a.face_verified_in as att_face_verified_in, a.face_verified_out as att_face_verified_out,
      a.is_within_area as att_is_within_area, a.status as att_status, a.notes as att_notes,
      a.modified_by_admin as att_modified_by_admin, a.modified_at as att_modified_at,
      a.is_holiday as att_is_holiday, a.holiday_title as att_holiday_title,
      a.event_id as att_event_id, a.event_title as att_event_title,
      a.special_status_id as att_special_status_id, a.location_status as att_location_status,
      a.checkout_verification_status as att_checkout_verification_status, a.checkout_verification_notes as att_checkout_verification_notes,
      a.approved_by_admin as att_approved_by_admin,
      ts.id as ts_id, ts.score as ts_score, ts.predicate as ts_predicate, ts.total_tepat_waktu as ts_total_tepat_waktu,
      ts.total_terlambat as ts_total_terlambat, ts.total_tidak_hadir as ts_total_tidak_hadir,
      ts.total_izin as ts_total_izin, ts.total_sakit as ts_total_sakit
    FROM users u
    LEFT JOIN attendance a ON u.uid = a.uid AND a.date = ?
    LEFT JOIN teacher_scores ts ON u.uid = ts.uid AND ts.month = ? AND ts.year = ?
    WHERE u.role = 'guru' AND (u.is_deleted = 0 OR u.is_deleted IS NULL)
  `;
  const params: any[] = [date, monthStr, year];

  if (division !== 'all') {
    sql += " AND u.division = ?";
    params.push(division);
  }

  if (search.trim()) {
    sql += " AND LOWER(u.full_name) LIKE ?";
    params.push(`%${search.toLowerCase().trim()}%`);
  }

  sql += " ORDER BY u.full_name ASC";

  const { results } = await c.env.DB.prepare(sql).bind(...params).all();

  const { dateStr: todayStr, timeStr: timeNowStr } = getJakartaDateTime();
  const isPast = date < todayStr;
  const isToday = date === todayStr;
  const isAfterCutoff = timeNowStr > '09:00';

  const mapped = results.map((row: any) => {
    let attendance = null;
    let computedStatus = 'belum_absen';

    const teacherHoliday = holidays.find((h: any) => {
      const appliesTo = h.applies_to.toLowerCase();
      const div = (row.division || 'sd').toLowerCase();
      return appliesTo === 'all' || appliesTo === div;
    });
    const isTodayHoliday = teacherHoliday && teacherHoliday.is_workday === 0;

    const statusRecord = specialStatuses.find((s: any) => s.uid === row.uid);

    if (row.att_id) {
      attendance = {
        id: row.att_id,
        uid: row.uid,
        date: row.att_date,
        division: row.att_division,
        location_name: row.att_location_name,
        check_in_time: row.att_check_in_time,
        check_out_time: row.att_check_out_time,
        lat_in: row.att_lat_in,
        lng_in: row.att_lng_in,
        lat_out: row.att_lat_out,
        lng_out: row.att_lng_out,
        face_verified_in: row.att_face_verified_in === 1,
        face_verified_out: row.att_face_verified_out === 1,
        is_within_area: row.att_is_within_area === 1,
        status: row.att_status,
        notes: row.att_notes,
        modified_by_admin: row.att_modified_by_admin === 1,
        modified_at: row.att_modified_at,
        created_at: row.att_date + "T00:00:00Z",
        updated_at: row.att_date + "T00:00:00Z",
        is_holiday: row.att_is_holiday === 1,
        holiday_title: row.att_holiday_title,
        event_id: row.att_event_id,
        event_title: row.att_event_title,
        special_status_id: row.att_special_status_id,
        location_status: row.att_location_status,
        checkout_verification_status: row.att_checkout_verification_status,
        checkout_verification_notes: row.att_checkout_verification_notes,
        approved_by_admin: row.att_approved_by_admin === 1
      };
      
      if (row.att_checkout_verification_status === 'pending') {
        computedStatus = 'needs_verification';
      } else {
        computedStatus = row.att_status as string;
      }
    } else {
      const teacherCreatedDateStr = row.created_at ? row.created_at.substring(0, 10) : "";
      if (teacherCreatedDateStr && date <= teacherCreatedDateStr) {
        computedStatus = 'belum_aktif';
      } else if (row.is_active === 0) {
        computedStatus = 'nonaktif';
      } else if (statusRecord) {
        computedStatus = statusRecord.status_type as string;
      } else if (isTodayHoliday) {
        computedStatus = 'libur';
      } else if (isPast || (isToday && isAfterCutoff)) {
        computedStatus = 'tidak_hadir';
      } else {
        computedStatus = 'belum_absen';
      }
    }

    let score = null;
    if (row.ts_id) {
      score = {
        id: row.ts_id,
        uid: row.uid,
        full_name: row.full_name,
        division: row.division,
        division_label: row.division_label,
        month: monthStr,
        year: year,
        total_work_days: 20,
        total_tepat_waktu: row.ts_total_tepat_waktu,
        total_terlambat: row.ts_total_terlambat,
        total_tidak_hadir: row.ts_total_tidak_hadir,
        total_izin: row.ts_total_izin,
        total_sakit: row.ts_total_sakit,
        total_check_out_missing: 0,
        attendance_percentage: 0,
        punctuality_percentage: 0,
        score: row.ts_score,
        predicate: row.ts_predicate,
        generated_at: "",
        updated_at: ""
      };
    }

    return {
      teacher: {
        uid: row.uid,
        full_name: row.full_name,
        email: row.email,
        phone: row.phone,
        is_active: row.is_active === 1,
        photo_url: row.photo_url,
        division: row.division,
        division_label: row.division_label,
        role: 'guru',
        created_at: row.created_at,
        updated_at: row.updated_at
      },
      attendance,
      score,
      computedStatus
    };
  });

  // Filter by status if specified and not 'all'
  let filtered = mapped;
  if (status !== 'all') {
    filtered = mapped.filter((item: any) => item.computedStatus === status);
  }

  return c.json({
    items: filtered,
    divisionCounts
  });
});

app.get('/api/admin/teacher-profile/:uid', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const { dateStr, month, year } = getJakartaDateTime();

  const user = await c.env.DB.prepare(
    "SELECT * FROM users WHERE uid = ? AND role = 'guru' AND (is_deleted = 0 OR is_deleted IS NULL)"
  ).bind(uid).first() as any;

  if (!user) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }

  const attendance = await c.env.DB.prepare(
    "SELECT * FROM attendance WHERE uid = ? AND date = ?"
  ).bind(uid, dateStr).first();

  const score = await c.env.DB.prepare(
    "SELECT * FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?"
  ).bind(uid, month, year).first();

  let formattedUser = {
    uid: user.uid,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    is_active: user.is_active === 1,
    photo_url: user.photo_url,
    division: user.division,
    division_label: user.division_label,
    division_location_name: user.division_location_name,
    created_at: user.created_at,
    updated_at: user.updated_at
  };

  return c.json({
    user: formattedUser,
    attendance: attendance || null,
    score: score || null
  });
});

app.get('/api/admin/teacher-score-history/:uid', authMiddleware, async (c) => {
  const uid = c.req.param('uid');
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM teacher_scores WHERE uid = ? ORDER BY year DESC, month DESC"
  ).bind(uid).all();

  return c.json(results || []);
});

// Calendar Endpoints
app.get('/api/admin/calendar', authMiddleware, async (c) => {
  const month = c.req.query('month'); // MM
  const yearStr = c.req.query('year'); // YYYY
  
  let query = 'SELECT * FROM school_calendar';
  let bindings: any[] = [];
  
  if (month && yearStr) {
    query += ' WHERE date LIKE ?';
    bindings.push(`${yearStr}-${month}%`);
  }
  query += ' ORDER BY date ASC';
  
  const { results } = await c.env.DB.prepare(query).bind(...bindings).all();
  return c.json(results || []);
});

app.post('/api/admin/calendar', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const { date, title, type, applies_to, is_workday, notes } = await c.req.json();
  if (!date || !title || !type || !applies_to || is_workday === undefined) {
    return c.json({ error: 'Parameter wajib diisi: date, title, type, applies_to, is_workday' }, 400);
  }
  
  // Validate date format YYYY-MM-DD
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) {
    return c.json({ error: 'Format tanggal harus YYYY-MM-DD' }, 400);
  }
  
  const id = `calendar_${Date.now()}`;
  const now = new Date().toISOString();
  
  await c.env.DB.prepare(
    `INSERT INTO school_calendar (id, date, title, type, applies_to, is_workday, notes, created_by, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, date, title, type, applies_to, is_workday, notes || null, jwt.uid, now, now).run();
  
  // Recompute scores for all teachers affected by this holiday
  const [yearStr, monthStr] = date.split('-');
  const year = parseInt(yearStr);
  
  let teacherQuery = "SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teacherBindings: any[] = [];
  if (applies_to !== 'all') {
    teacherQuery += " AND division = ?";
    teacherBindings.push(applies_to);
  }
  const { results: teachers } = await c.env.DB.prepare(teacherQuery).bind(...teacherBindings).all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, monthStr, year);
  }
  
  return c.json({ success: true, id });
});

app.put('/api/admin/calendar/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const { title, type, applies_to, is_workday, notes } = await c.req.json();
  
  const existing = await c.env.DB.prepare('SELECT * FROM school_calendar WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Hari libur tidak ditemukan' }, 404);
  }
  
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE school_calendar SET title = ?, type = ?, applies_to = ?, is_workday = ?, notes = ?, updated_at = ? WHERE id = ?`
  ).bind(title, type, applies_to, is_workday, notes || null, now, id).run();
  
  // Recompute scores
  const [yearStr, monthStr] = existing.date.split('-');
  const year = parseInt(yearStr);
  
  let teacherQuery = "SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teacherBindings: any[] = [];
  if (applies_to !== 'all' || existing.applies_to !== 'all') {
    if (applies_to === existing.applies_to) {
      teacherQuery += " AND division = ?";
      teacherBindings.push(applies_to);
    }
  }
  const { results: teachers } = await c.env.DB.prepare(teacherQuery).bind(...teacherBindings).all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, monthStr, year);
  }
  
  return c.json({ success: true });
});

app.delete('/api/admin/calendar/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM school_calendar WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Hari libur tidak ditemukan' }, 404);
  }
  
  await c.env.DB.prepare('DELETE FROM school_calendar WHERE id = ?').bind(id).run();
  
  // Recompute scores
  const [yearStr, monthStr] = existing.date.split('-');
  const year = parseInt(yearStr);
  
  let teacherQuery = "SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teacherBindings: any[] = [];
  if (existing.applies_to !== 'all') {
    teacherQuery += " AND division = ?";
    teacherBindings.push(existing.applies_to);
  }
  const { results: teachers } = await c.env.DB.prepare(teacherQuery).bind(...teacherBindings).all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, monthStr, year);
  }
  
  return c.json({ success: true });
});

app.get('/api/admin/calendar/check-date', authMiddleware, async (c) => {
  const date = c.req.query('date');
  const division = c.req.query('division') || 'all';
  if (!date) {
    return c.json({ error: 'Parameter date wajib diisi' }, 400);
  }
  
  const holiday = await checkHolidayForDivision(c.env.DB, date, division);
  if (holiday) {
    return c.json({
      date: holiday.date,
      isHoliday: holiday.is_workday === 0,
      isWorkday: holiday.is_workday === 1,
      title: holiday.title,
      type: holiday.type,
      applies_to: holiday.applies_to,
      notes: holiday.notes,
      is_holiday: holiday.is_workday === 0,
      holiday: holiday
    });
  } else {
    return c.json({
      date,
      isHoliday: false,
      isWorkday: false,
      title: null,
      type: null,
      applies_to: null,
      notes: null,
      is_holiday: false,
      holiday: null
    });
  }
});

// Official Events Endpoints
app.get('/api/admin/events', authMiddleware, async (c) => {
  const month = c.req.query('month');
  const yearStr = c.req.query('year');
  const division = c.req.query('division');
  const eventType = c.req.query('event_type');
  
  let query = 'SELECT * FROM official_events';
  let conditions: string[] = [];
  let bindings: any[] = [];
  
  if (month && yearStr) {
    const prefix = `${yearStr}-${month}`;
    conditions.push(`(date_start LIKE ? OR date_end LIKE ? OR (date_start <= ? AND date_end >= ?))`);
    bindings.push(`${prefix}%`, `${prefix}%`, `${prefix}-31`, `${prefix}-01`);
  }
  
  if (eventType) {
    conditions.push('event_type = ?');
    bindings.push(eventType);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += ' ORDER BY date_start ASC';
  
  const { results } = await c.env.DB.prepare(query).bind(...bindings).all();
  
  let filtered = results || [];
  if (division && division !== 'all') {
    filtered = filtered.filter((event: any) => {
      if (event.applies_to === 'all') return true;
      if (event.applies_to === 'division') {
        try {
          const divList = JSON.parse(event.allowed_divisions || '[]');
          return divList.includes(division);
        } catch (e) {
          return false;
        }
      }
      return false;
    });
  }
  
  return c.json(filtered);
});

app.post('/api/admin/events', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const body = await c.req.json();
  const {
    title,
    event_type,
    date_start,
    date_end,
    applies_to,
    allowed_divisions,
    allowed_teacher_uids,
    location_name,
    latitude,
    longitude,
    radius_meters,
    allow_check_in,
    allow_check_out,
    affects_score,
    notes
  } = body;
  
  if (!title || !event_type || !date_start || !date_end || !applies_to) {
    return c.json({ error: 'Parameter wajib diisi: title, event_type, date_start, date_end, applies_to' }, 400);
  }
  
  const id = `event_${Date.now()}`;
  const now = new Date().toISOString();
  
  await c.env.DB.prepare(
    `INSERT INTO official_events 
     (id, title, event_type, date_start, date_end, applies_to, allowed_divisions, allowed_teacher_uids, location_name, latitude, longitude, radius_meters, allow_check_in, allow_check_out, affects_score, notes, created_by, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    title,
    event_type,
    date_start,
    date_end,
    applies_to,
    allowed_divisions ? JSON.stringify(allowed_divisions) : null,
    allowed_teacher_uids ? JSON.stringify(allowed_teacher_uids) : null,
    location_name || null,
    latitude !== undefined ? parseFloat(latitude) : null,
    longitude !== undefined ? parseFloat(longitude) : null,
    radius_meters !== undefined ? parseInt(radius_meters) : null,
    allow_check_in ? 1 : 0,
    allow_check_out ? 1 : 0,
    affects_score ? 1 : 0,
    notes || null,
    jwt.uid,
    now,
    now
  ).run();
  
  const startMonth = date_start.split('-')[1];
  const startYear = parseInt(date_start.split('-')[0]);
  
  let teacherQuery = "SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0";
  const { results: teachers } = await c.env.DB.prepare(teacherQuery).all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, startMonth, startYear);
  }
  
  return c.json({ success: true, id });
});

app.put('/api/admin/events/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const body = await c.req.json();
  const {
    title,
    event_type,
    date_start,
    date_end,
    applies_to,
    allowed_divisions,
    allowed_teacher_uids,
    location_name,
    latitude,
    longitude,
    radius_meters,
    allow_check_in,
    allow_check_out,
    affects_score,
    notes
  } = body;
  
  const existing = await c.env.DB.prepare('SELECT * FROM official_events WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Kegiatan tidak ditemukan' }, 404);
  }
  
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE official_events SET 
      title = ?, 
      event_type = ?, 
      date_start = ?, 
      date_end = ?, 
      applies_to = ?, 
      allowed_divisions = ?, 
      allowed_teacher_uids = ?, 
      location_name = ?, 
      latitude = ?, 
      longitude = ?, 
      radius_meters = ?, 
      allow_check_in = ?, 
      allow_check_out = ?, 
      affects_score = ?, 
      notes = ?, 
      updated_at = ? 
     WHERE id = ?`
  ).bind(
    title,
    event_type,
    date_start,
    date_end,
    applies_to,
    allowed_divisions ? JSON.stringify(allowed_divisions) : null,
    allowed_teacher_uids ? JSON.stringify(allowed_teacher_uids) : null,
    location_name || null,
    latitude !== undefined ? parseFloat(latitude) : null,
    longitude !== undefined ? parseFloat(longitude) : null,
    radius_meters !== undefined ? parseInt(radius_meters) : null,
    allow_check_in ? 1 : 0,
    allow_check_out ? 1 : 0,
    affects_score ? 1 : 0,
    notes || null,
    now,
    id
  ).run();
  
  const startMonth = date_start.split('-')[1];
  const startYear = parseInt(date_start.split('-')[0]);
  const { results: teachers } = await c.env.DB.prepare("SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0").all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, startMonth, startYear);
  }
  
  return c.json({ success: true });
});

app.delete('/api/admin/events/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM official_events WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Kegiatan tidak ditemukan' }, 404);
  }
  
  await c.env.DB.prepare('DELETE FROM official_events WHERE id = ?').bind(id).run();
  
  const startMonth = existing.date_start.split('-')[1];
  const startYear = parseInt(existing.date_start.split('-')[0]);
  const {results: teachers} = await c.env.DB.prepare("SELECT uid FROM users WHERE role = 'guru' AND is_deleted = 0").all();
  for (const t of teachers) {
    await recomputeTeacherScoreAndSummary(c.env.DB, t.uid as string, startMonth, startYear);
  }
  
  return c.json({ success: true });
});

app.get('/api/admin/events/active', authMiddleware, async (c) => {
  const date = c.req.query('date') || getJakartaDateTime().dateStr;
  const uid = c.req.query('uid');
  if (!uid) {
    return c.json({ error: 'Parameter uid wajib diisi' }, 400);
  }
  
  const teacher = await c.env.DB.prepare('SELECT division FROM users WHERE uid = ? AND is_deleted = 0').bind(uid).first() as any;
  if (!teacher) {
    return c.json({ error: 'Guru tidak ditemukan' }, 404);
  }
  
  const activeEvents = await getActiveEventsForTeacher(c.env.DB, uid, teacher.division || 'sd', date);
  return c.json(activeEvents);
});

// Special Statuses Endpoints
app.get('/api/admin/teacher-special-statuses', authMiddleware, async (c) => {
  const uid = c.req.query('uid');
  const month = c.req.query('month');
  const yearStr = c.req.query('year');
  
  let query = `
    SELECT ts.*, u.full_name, u.division, u.division_label, u.email 
    FROM teacher_special_statuses ts
    LEFT JOIN users u ON ts.uid = u.uid
  `;
  let conditions: string[] = [];
  let bindings: any[] = [];
  
  if (uid) {
    conditions.push('ts.uid = ?');
    bindings.push(uid);
  }
  
  if (month && yearStr) {
    const prefix = `${yearStr}-${month}`;
    conditions.push(`(ts.date_start LIKE ? OR ts.date_end LIKE ? OR (ts.date_start <= ? AND ts.date_end >= ?))`);
    bindings.push(`${prefix}%`, `${prefix}%`, `${prefix}-31`, `${prefix}-01`);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += ' ORDER BY ts.date_start DESC';
  
  const { results } = await c.env.DB.prepare(query).bind(...bindings).all();
  return c.json(results || []);
});

app.post('/api/admin/teacher-special-statuses', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const { uid, date_start, date_end, status_type, title, score_effect, notes } = await c.req.json();
  if (!uid || !date_start || !date_end || !status_type || !title || !score_effect) {
    return c.json({ error: 'Parameter wajib diisi: uid, date_start, date_end, status_type, title, score_effect' }, 400);
  }
  
  const id = `status_${Date.now()}`;
  const now = new Date().toISOString();
  
  await c.env.DB.prepare(
    `INSERT INTO teacher_special_statuses 
     (id, uid, date_start, date_end, status_type, title, score_effect, notes, approved_by, approved_at, created_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    uid,
    date_start,
    date_end,
    status_type,
    title,
    score_effect,
    notes || null,
    jwt.uid,
    now,
    now,
    now
  ).run();
  
  const startMonth = date_start.split('-')[1];
  const startYear = parseInt(date_start.split('-')[0]);
  await recomputeTeacherScoreAndSummary(c.env.DB, uid, startMonth, startYear);
  
  return c.json({ success: true, id });
});

app.put('/api/admin/teacher-special-statuses/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const { date_start, date_end, status_type, title, score_effect, notes } = await c.req.json();
  
  const existing = await c.env.DB.prepare('SELECT * FROM teacher_special_statuses WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Status khusus tidak ditemukan' }, 404);
  }
  
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE teacher_special_statuses SET 
      date_start = ?, 
      date_end = ?, 
      status_type = ?, 
      title = ?, 
      score_effect = ?, 
      notes = ?, 
      updated_at = ? 
     WHERE id = ?`
  ).bind(
    date_start,
    date_end,
    status_type,
    title,
    score_effect,
    notes || null,
    now,
    id
  ).run();
  
  const oldStartMonth = existing.date_start.split('-')[1];
  const oldStartYear = parseInt(existing.date_start.split('-')[0]);
  await recomputeTeacherScoreAndSummary(c.env.DB, existing.uid, oldStartMonth, oldStartYear);
  
  const newStartMonth = date_start.split('-')[1];
  const newStartYear = parseInt(date_start.split('-')[0]);
  if (newStartMonth !== oldStartMonth || newStartYear !== oldStartYear) {
    await recomputeTeacherScoreAndSummary(c.env.DB, existing.uid, newStartMonth, newStartYear);
  }
  
  return c.json({ success: true });
});

app.delete('/api/admin/teacher-special-statuses/:id', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM teacher_special_statuses WHERE id = ?').bind(id).first() as any;
  if (!existing) {
    return c.json({ error: 'Status khusus tidak ditemukan' }, 404);
  }
  
  await c.env.DB.prepare('DELETE FROM teacher_special_statuses WHERE id = ?').bind(id).run();
  
  const startMonth = existing.date_start.split('-')[1];
  const startYear = parseInt(existing.date_start.split('-')[0]);
  await recomputeTeacherScoreAndSummary(c.env.DB, existing.uid, startMonth, startYear);
  
  return c.json({ success: true });
});

// Check-out Verification Endpoints
app.get('/api/admin/checkout-verifications', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const status = c.req.query('status') || 'pending';
  
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, u.full_name, u.division as user_division, u.division_label as user_division_label 
     FROM attendance a
     JOIN users u ON a.uid = u.uid
     WHERE a.checkout_verification_status = ?
     ORDER BY a.date DESC, a.check_out_time DESC`
  ).bind(status).all();
  
  return c.json(results || []);
});

app.put('/api/admin/checkout-verifications/:attendanceId', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  
  const attendanceId = c.req.param('attendanceId');
  const { status, notes } = await c.req.json();
  
  if (!status || !['approved', 'rejected'].includes(status)) {
    return c.json({ error: 'Status verifikasi harus approved atau rejected' }, 400);
  }
  
  const existing = await c.env.DB.prepare('SELECT * FROM attendance WHERE id = ?').bind(attendanceId).first() as any;
  if (!existing) {
    return c.json({ error: 'Data absensi tidak ditemukan' }, 404);
  }
  
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE attendance SET 
      checkout_verification_status = ?, 
      checkout_verification_notes = ?, 
      approved_by_admin = ?,
      updated_at = ? 
     WHERE id = ?`
  ).bind(
    status,
    notes || null,
    status === 'approved' ? 1 : 0,
    now,
    attendanceId
  ).run();
  
  const [yearStr, monthStr] = existing.date.split('-');
  const year = parseInt(yearStr);
  await recomputeTeacherScoreAndSummary(c.env.DB, existing.uid, monthStr, year);
  
  return c.json({ success: true });
});

// Report Preview & Export Endpoints
app.get('/api/admin/reports/attendance-daily', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const dateStr = c.req.query('date');
  const division = c.req.query('division') || 'all';

  if (!dateStr) {
    return c.json({ error: 'Parameter date wajib diisi' }, 400);
  }

  // 1. Get holiday config
  const holiday = await checkHolidayForDivision(c.env.DB, dateStr, division);
  const isTodayHoliday = holiday && holiday.is_workday === 0;

  // 2. Get active teachers
  let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teachersParams: any[] = [];
  if (division !== 'all') {
    teachersQuery += " AND division = ?";
    teachersParams.push(division);
  }
  teachersQuery += " ORDER BY division ASC, full_name ASC";
  const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

  // 3. Get attendance records for this date
  const attendance = (await c.env.DB.prepare(
    "SELECT * FROM attendance WHERE date = ?"
  ).bind(dateStr).all()).results as any[];

  // 4. Get active special statuses
  const specialStatuses = (await c.env.DB.prepare(
    "SELECT * FROM teacher_special_statuses WHERE date_start <= ? AND date_end >= ?"
  ).bind(dateStr, dateStr).all()).results as any[];

  // Map data
  const rows = teachers.map((teacher: any) => {
    const record = attendance.find((r: any) => r.uid === teacher.uid);
    const specStatus = specialStatuses.find((s: any) => s.uid === teacher.uid);
    
    let computedStatus = 'belum_absen';
    let checkInTime = '-';
    let checkOutTime = '-';
    let faceVerified = '-';
    let locationStatusLabel = '-';
    let notes = '-';

    if (record) {
      checkInTime = record.check_in_time || '-';
      checkOutTime = record.check_out_time || '-';
      faceVerified = record.face_verified_in === 1 ? 'Terverifikasi' : 'Tidak';
      
      if (record.location_status === 'valid_division_location') locationStatusLabel = 'Valid';
      else if (record.location_status === 'valid_event_location') locationStatusLabel = 'Lokasi Kegiatan';
      else if (record.location_status === 'valid_alkarim_location') locationStatusLabel = 'Lokasi Al-Karim';
      else if (record.checkout_verification_status === 'pending') locationStatusLabel = 'Perlu Verifikasi';
      else if (record.location_status === 'outside_allowed_location') locationStatusLabel = 'Di Luar Area';

      computedStatus = record.status;
      notes = record.notes || '-';
    } else {
      if (isTodayHoliday) {
        computedStatus = 'libur';
        notes = holiday.title;
      } else if (specStatus) {
        computedStatus = specStatus.status_type;
        notes = specStatus.title;
      } else {
        const todayStr = getJakartaDateTime().dateStr;
        if (dateStr < todayStr) {
          computedStatus = 'tidak_hadir';
        } else {
          computedStatus = 'belum_absen';
        }
      }
    }

    return {
      uid: teacher.uid,
      full_name: teacher.full_name,
      division: teacher.division,
      division_label: teacher.division_label,
      email: teacher.email,
      status: computedStatus,
      check_in_time: checkInTime,
      check_out_time: checkOutTime,
      face_verified: faceVerified,
      location_status: locationStatusLabel,
      notes: notes
    };
  });

  const totalGuru = teachers.length;
  const totalHadir = rows.filter(r => r.status === 'tepat_waktu' || r.status === 'terlambat').length;
  const totalTepat = rows.filter(r => r.status === 'tepat_waktu').length;
  const totalLambat = rows.filter(r => r.status === 'terlambat').length;
  const totalAlpha = rows.filter(r => r.status === 'tidak_hadir').length;
  const totalIzin = rows.filter(r => r.status === 'izin').length;
  const totalSakit = rows.filter(r => r.status === 'sakit').length;
  const totalLibur = rows.filter(r => r.status === 'libur').length;
  const totalPiket = rows.filter(r => r.status === 'piket_libur').length;
  const totalStatusKhusus = rows.filter(r => ['cuti_disetujui', 'tugas_sekolah', 'pelatihan', 'rapat_gabungan'].includes(r.status)).length;

  return c.json({
    metadata: {
      report_type: 'daily',
      date: dateStr,
      division,
      is_holiday: isTodayHoliday,
      holiday_title: isTodayHoliday ? holiday.title : null,
      printed_at: new Date().toISOString(),
      printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
    },
    summary: {
      total_guru: totalGuru,
      total_hadir: totalHadir,
      total_tepat_waktu: totalTepat,
      total_terlambat: totalLambat,
      total_tidak_hadir: totalAlpha,
      total_izin: totalIzin,
      total_sakit: totalSakit,
      total_libur: totalLibur,
      total_piket_libur: totalPiket,
      total_status_khusus: totalStatusKhusus
    },
    rows
  });
});

app.get('/api/admin/reports/attendance-monthly', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const monthStr = c.req.query('month');
  const yearStr = c.req.query('year');
  const division = c.req.query('division') || 'all';

  if (!monthStr || !yearStr) {
    return c.json({ error: 'Parameter month dan year wajib diisi' }, 400);
  }

  const year = parseInt(yearStr);

  let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teachersParams: any[] = [];
  if (division !== 'all') {
    teachersQuery += " AND division = ?";
    teachersParams.push(division);
  }
  const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

  for (const teacher of teachers) {
    const existingScore = await c.env.DB.prepare(
      "SELECT id FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?"
    ).bind(teacher.uid, monthStr, year).first();
    if (!existingScore) {
      await recomputeTeacherScoreAndSummary(c.env.DB, teacher.uid as string, monthStr, year);
    }
  }

  let scoresQuery = `
    SELECT ts.*, u.email 
    FROM teacher_scores ts
    JOIN users u ON ts.uid = u.uid
    WHERE ts.month = ? AND ts.year = ? AND u.is_deleted = 0
  `;
  let scoresParams: any[] = [monthStr, year];
  if (division !== 'all') {
    scoresQuery += " AND u.division = ?";
    scoresParams.push(division);
  }
  scoresQuery += " ORDER BY u.division ASC, u.full_name ASC";

  const finalScores = (await c.env.DB.prepare(scoresQuery).bind(...scoresParams).all()).results as any[];

  const rows = finalScores.map((s: any, idx: number) => ({
    no: idx + 1,
    uid: s.uid,
    full_name: s.full_name,
    division: s.division,
    division_label: s.division_label,
    email: s.email,
    tepat_waktu: s.total_tepat_waktu || 0,
    terlambat: s.total_terlambat || 0,
    tidak_hadir: s.total_tidak_hadir || 0,
    izin: s.total_izin || 0,
    sakit: s.total_sakit || 0,
    libur: s.total_libur || 0,
    piket_libur: s.total_piket_libur || 0,
    score: s.score || 0,
    predicate: s.predicate || 'Baik'
  }));

  const totalGuru = rows.length;
  const totalWorkDays = finalScores[0]?.total_work_days || 20;
  const totalLibur = finalScores[0]?.total_libur || 0;
  const totalTepat = rows.reduce((acc, curr) => acc + curr.tepat_waktu, 0);
  const totalLambat = rows.reduce((acc, curr) => acc + curr.terlambat, 0);
  const totalAlpha = rows.reduce((acc, curr) => acc + curr.tidak_hadir, 0);
  const totalIzin = rows.reduce((acc, curr) => acc + curr.izin, 0);
  const totalSakit = rows.reduce((acc, curr) => acc + curr.sakit, 0);
  const totalPiket = rows.reduce((acc, curr) => acc + curr.piket_libur, 0);
  
  let totalPresencePercentage = 0;
  finalScores.forEach((s: any) => {
    totalPresencePercentage += s.attendance_percentage || 0;
  });
  const avgPresence = totalGuru > 0 ? Math.round(totalPresencePercentage / totalGuru) : 0;

  return c.json({
    metadata: {
      report_type: 'monthly',
      month: monthStr,
      year: yearStr,
      division,
      total_work_days: totalWorkDays,
      total_libur: totalLibur,
      printed_at: new Date().toISOString(),
      printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
    },
    summary: {
      total_guru: totalGuru,
      total_work_days: totalWorkDays,
      total_libur: totalLibur,
      total_tepat_waktu: totalTepat,
      total_terlambat: totalLambat,
      total_tidak_hadir: totalAlpha,
      total_izin: totalIzin,
      total_sakit: totalSakit,
      total_piket_libur: totalPiket,
      avg_presence: avgPresence
    },
    rows
  });
});

app.get('/api/admin/reports/teacher-scores', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const monthStr = c.req.query('month');
  const yearStr = c.req.query('year');
  const division = c.req.query('division') || 'all';

  if (!monthStr || !yearStr) {
    return c.json({ error: 'Parameter month dan year wajib diisi' }, 400);
  }

  const year = parseInt(yearStr);

  let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
  let teachersParams: any[] = [];
  if (division !== 'all') {
    teachersQuery += " AND division = ?";
    teachersParams.push(division);
  }
  const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

  for (const teacher of teachers) {
    const existingScore = await c.env.DB.prepare(
      "SELECT id FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?"
    ).bind(teacher.uid, monthStr, year).first();
    if (!existingScore) {
      await recomputeTeacherScoreAndSummary(c.env.DB, teacher.uid as string, monthStr, year);
    }
  }

  let scoreQuery = `
    SELECT ts.*, u.email 
    FROM teacher_scores ts
    JOIN users u ON ts.uid = u.uid
    WHERE ts.month = ? AND ts.year = ? AND u.is_deleted = 0
  `;
  let scoreParams: any[] = [monthStr, year];
  if (division !== 'all') {
    scoreQuery += " AND u.division = ?";
    scoreParams.push(division);
  }
  scoreQuery += ` ORDER BY ts.score DESC, ts.total_tepat_waktu DESC, ts.total_terlambat ASC, u.full_name ASC`;

  const sortedScores = (await c.env.DB.prepare(scoreQuery).bind(...scoreParams).all()).results as any[];

  const rows = sortedScores.map((s: any, idx: number) => ({
    no: idx + 1,
    uid: s.uid,
    full_name: s.full_name,
    division: s.division,
    division_label: s.division_label,
    email: s.email,
    tepat_waktu: s.total_tepat_waktu || 0,
    terlambat: s.total_terlambat || 0,
    tidak_hadir: s.total_tidak_hadir || 0,
    izin: s.total_izin || 0,
    sakit: s.total_sakit || 0,
    check_out_missing: s.total_check_out_missing || 0,
    score: s.score || 0,
    predicate: s.predicate || 'Baik'
  }));

  const totalGuru = rows.length;
  let totalScoreSum = 0;
  let highestScore = 0;
  let lowestScore = 100;
  let sangatBaikCount = 0;
  let perluPembinaanCount = 0;
  let totalAlpha = 0;
  let totalTerlambat = 0;

  if (totalGuru > 0) {
    lowestScore = rows[0].score;
    rows.forEach(r => {
      totalScoreSum += r.score;
      if (r.score > highestScore) highestScore = r.score;
      if (r.score < lowestScore) lowestScore = r.score;
      if (r.predicate === 'Sangat Baik') sangatBaikCount++;
      if (r.predicate === 'Perlu Pembinaan' || r.predicate === 'Perhatian Khusus') perluPembinaanCount++;
      totalAlpha += r.tidak_hadir;
      totalTerlambat += r.terlambat;
    });
  } else {
    lowestScore = 0;
  }

  const avgScore = totalGuru > 0 ? Math.round(totalScoreSum / totalGuru) : 0;

  return c.json({
    metadata: {
      report_type: 'score',
      month: monthStr,
      year: yearStr,
      division,
      printed_at: new Date().toISOString(),
      printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
    },
    summary: {
      avg_score: avgScore,
      highest_score: highestScore,
      lowest_score: lowestScore,
      sangat_baik_count: sangatBaikCount,
      perlu_pembinaan_count: perluPembinaanCount,
      total_tidak_hadir: totalAlpha,
      total_terlambat: totalTerlambat,
      total_guru: totalGuru
    },
    rows
  });
});

function calculateWorkdaysAndHolidays(year: number, month: number, targetDivision: string, calendarDays: any[]) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  let effective = 0;
  let holiday = 0;
  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = String(day).padStart(2, '0');
    const dateStr = `${prefix}-${dayStr}`;
    const parsedDate = new Date(dateStr);
    const dayOfWeek = parsedDate.getDay();
    const isSunday = dayOfWeek === 0;

    const cal = calendarDays.find((h: any) => {
      if (h.date !== dateStr) return false;
      const appliesTo = h.applies_to.toLowerCase();
      return appliesTo === 'all' || appliesTo === targetDivision.toLowerCase();
    });

    if (cal) {
      if (cal.is_workday === 0) {
        holiday++;
      } else {
        effective++;
      }
    } else {
      if (isSunday) {
        holiday++;
      } else {
        effective++;
      }
    }
  }
  return { effective, holiday };
}

app.get('/api/admin/reports/preview', authMiddleware, async (c) => {
  const jwt = c.get('jwtPayload');
  if (jwt.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const type = c.req.query('type') || 'daily';
  const format = c.req.query('format') || 'pdf';
  const date = c.req.query('date');
  const month = c.req.query('month');
  const year = c.req.query('year');
  const division = c.req.query('division') || 'all';

  let holidayInfo = null;
  let effectiveWorkdays: any = 0;
  let holidayCount: any = 0;

  if (type === 'daily') {
    if (!date) return c.json({ error: 'Parameter date wajib diisi' }, 400);
    const holiday = await checkHolidayForDivision(c.env.DB, date, division);
    if (holiday && holiday.is_workday === 0) {
      holidayInfo = holiday.title;
      holidayCount = 1;
    } else {
      const parsedDate = new Date(date);
      const dayOfWeek = parsedDate.getDay();
      if (dayOfWeek === 0) {
        holidayInfo = 'Akhir Pekan (Weekend)';
        holidayCount = 1;
      } else {
        effectiveWorkdays = 1;
      }
    }
  } else {
    if (!month || !year) return c.json({ error: 'Parameter month dan year wajib diisi' }, 400);
    const prefix = `${year}-${month}`;
    const calendarDays = (await c.env.DB.prepare(
      "SELECT * FROM school_calendar WHERE date LIKE ?"
    ).bind(`${prefix}%`).all()).results as any[];
    
    if (division === 'all') {
      const divisionsList = ['tk', 'sd', 'smp', 'sma'];
      const results = divisionsList.map(div => {
        return calculateWorkdaysAndHolidays(parseInt(year!), parseInt(month!), div, calendarDays);
      });
      
      const firstRes = results[0];
      const allSameEffective = results.every(r => r.effective === firstRes.effective);
      const allSameHoliday = results.every(r => r.holiday === firstRes.holiday);
      
      if (allSameEffective) {
        effectiveWorkdays = firstRes.effective;
      } else {
        effectiveWorkdays = "Bervariasi per divisi";
      }
      
      if (allSameHoliday) {
        holidayCount = firstRes.holiday;
      } else {
        holidayCount = "Bervariasi per divisi";
      }
    } else {
      const res = calculateWorkdaysAndHolidays(parseInt(year!), parseInt(month!), division, calendarDays);
      effectiveWorkdays = res.effective;
      holidayCount = res.holiday;
    }
  }

  let reportData: any = null;
  
  if (type === 'daily') {
    const holiday = await checkHolidayForDivision(c.env.DB, date!, division);
    const isTodayHoliday = holiday && holiday.is_workday === 0;

    let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
    let teachersParams: any[] = [];
    if (division !== 'all') {
      teachersQuery += " AND division = ?";
      teachersParams.push(division);
    }
    teachersQuery += " ORDER BY division ASC, full_name ASC";
    const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

    const attendance = (await c.env.DB.prepare(
      "SELECT * FROM attendance WHERE date = ?"
    ).bind(date).all()).results as any[];

    const specialStatuses = (await c.env.DB.prepare(
      "SELECT * FROM teacher_special_statuses WHERE date_start <= ? AND date_end >= ?"
    ).bind(date, date).all()).results as any[];

    const rows = teachers.map((teacher: any) => {
      const record = attendance.find((r: any) => r.uid === teacher.uid);
      const specStatus = specialStatuses.find((s: any) => s.uid === teacher.uid);
      
      let computedStatus = 'belum_absen';
      let checkInTime = '-';
      let checkOutTime = '-';
      let faceVerified = '-';
      let locationStatusLabel = '-';
      let notes = '-';

      if (record) {
        checkInTime = record.check_in_time || '-';
        checkOutTime = record.check_out_time || '-';
        faceVerified = record.face_verified_in === 1 ? 'Terverifikasi' : 'Tidak';
        
        if (record.location_status === 'valid_division_location') locationStatusLabel = 'Valid';
        else if (record.location_status === 'valid_event_location') locationStatusLabel = 'Lokasi Kegiatan';
        else if (record.location_status === 'valid_alkarim_location') locationStatusLabel = 'Lokasi Al-Karim';
        else if (record.checkout_verification_status === 'pending') locationStatusLabel = 'Perlu Verifikasi';
        else if (record.location_status === 'outside_allowed_location') locationStatusLabel = 'Di Luar Area';

        computedStatus = record.status;
        notes = record.notes || '-';
      } else {
        if (isTodayHoliday) {
          computedStatus = 'libur';
          notes = holiday.title;
        } else if (specStatus) {
          computedStatus = specStatus.status_type;
          notes = specStatus.title;
        } else {
          const todayStr = getJakartaDateTime().dateStr;
          if (date! < todayStr) {
            computedStatus = 'tidak_hadir';
          } else {
            computedStatus = 'belum_absen';
          }
        }
      }

      return {
        uid: teacher.uid,
        full_name: teacher.full_name,
        division: teacher.division,
        division_label: teacher.division_label,
        email: teacher.email,
        status: computedStatus,
        check_in_time: checkInTime,
        check_out_time: checkOutTime,
        face_verified: faceVerified,
        location_status: locationStatusLabel,
        notes: notes
      };
    });

    let totalGuru = teachers.length;
    let totalHadir = rows.filter(r => r.status === 'tepat_waktu' || r.status === 'terlambat').length;
    let totalTepat = rows.filter(r => r.status === 'tepat_waktu').length;
    let totalLambat = rows.filter(r => r.status === 'terlambat').length;
    let totalAlpha = rows.filter(r => r.status === 'tidak_hadir').length;
    let totalIzin = rows.filter(r => r.status === 'izin').length;
    let totalSakit = rows.filter(r => r.status === 'sakit').length;
    let totalLibur = rows.filter(r => r.status === 'libur').length;
    let totalPiket = rows.filter(r => r.status === 'piket_libur').length;
    let totalStatusKhusus = rows.filter(r => ['cuti_disetujui', 'tugas_sekolah', 'pelatihan', 'rapat_gabungan'].includes(r.status)).length;

    reportData = {
      metadata: {
        report_type: 'daily',
        format,
        date,
        division,
        is_holiday: isTodayHoliday,
        holiday_title: isTodayHoliday ? holiday.title : null,
        effective_workdays: isTodayHoliday ? 0 : 1,
        holiday_count: isTodayHoliday ? 1 : 0,
        printed_at: new Date().toISOString(),
        printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
      },
      summary: {
        total_guru: totalGuru,
        total_hadir: totalHadir,
        total_tepat_waktu: totalTepat,
        total_terlambat: totalLambat,
        total_tidak_hadir: totalAlpha,
        total_izin: totalIzin,
        total_sakit: totalSakit,
        total_libur: totalLibur,
        total_piket_libur: totalPiket,
        total_status_khusus: totalStatusKhusus
      },
      rows
    };
  } else if (type === 'monthly') {
    let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
    let teachersParams: any[] = [];
    if (division !== 'all') {
      teachersQuery += " AND division = ?";
      teachersParams.push(division);
    }
    const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

    for (const teacher of teachers) {
      const existingScore = await c.env.DB.prepare(
        "SELECT id FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?"
      ).bind(teacher.uid, month, parseInt(year!)).first();
      if (!existingScore) {
        await recomputeTeacherScoreAndSummary(c.env.DB, teacher.uid as string, month!, parseInt(year!));
      }
    }

    let scoresQuery = `
      SELECT ts.*, u.email 
      FROM teacher_scores ts
      JOIN users u ON ts.uid = u.uid
      WHERE ts.month = ? AND ts.year = ? AND u.is_deleted = 0
    `;
    let scoresParams: any[] = [month, parseInt(year!)];
    if (division !== 'all') {
      scoresQuery += " AND u.division = ?";
      scoresParams.push(division);
    }
    scoresQuery += " ORDER BY u.division ASC, u.full_name ASC";

    const finalScores = (await c.env.DB.prepare(scoresQuery).bind(...scoresParams).all()).results as any[];

    const rows = finalScores.map((s: any, idx: number) => ({
      no: idx + 1,
      uid: s.uid,
      full_name: s.full_name,
      division: s.division,
      division_label: s.division_label,
      email: s.email,
      tepat_waktu: s.total_tepat_waktu || 0,
      terlambat: s.total_terlambat || 0,
      tidak_hadir: s.total_tidak_hadir || 0,
      izin: s.total_izin || 0,
      sakit: s.total_sakit || 0,
      libur: s.total_libur || 0,
      piket_libur: s.total_piket_libur || 0,
      score: s.score || 0,
      predicate: s.predicate || 'Baik'
    }));

    const totalGuru = rows.length;
    const totalTepat = rows.reduce((acc, curr) => acc + curr.tepat_waktu, 0);
    const totalLambat = rows.reduce((acc, curr) => acc + curr.terlambat, 0);
    const totalAlpha = rows.reduce((acc, curr) => acc + curr.tidak_hadir, 0);
    const totalIzin = rows.reduce((acc, curr) => acc + curr.izin, 0);
    const totalSakit = rows.reduce((acc, curr) => acc + curr.sakit, 0);
    const totalPiket = rows.reduce((acc, curr) => acc + curr.piket_libur, 0);
    
    let totalAttendedDays = 0;
    let totalPossibleDays = 0;
    finalScores.forEach((s: any) => {
      const tepat = s.total_tepat_waktu || 0;
      const telat = s.total_terlambat || 0;
      const piket = s.total_piket_libur || 0;
      const workDays = s.total_work_days || 0;
      
      totalAttendedDays += (tepat + telat + piket);
      totalPossibleDays += workDays;
    });
    const avgPresence = totalPossibleDays > 0 ? Math.round((totalAttendedDays / totalPossibleDays) * 100) : "-";

    reportData = {
      metadata: {
        report_type: 'monthly',
        format,
        month,
        year,
        division,
        effective_workdays: effectiveWorkdays,
        holiday_count: holidayCount,
        printed_at: new Date().toISOString(),
        printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
      },
      summary: {
        total_guru: totalGuru,
        total_work_days: effectiveWorkdays,
        total_libur: holidayCount,
        total_tepat_waktu: totalTepat,
        total_terlambat: totalLambat,
        total_tidak_hadir: totalAlpha,
        total_izin: totalIzin,
        total_sakit: totalSakit,
        total_piket_libur: totalPiket,
        avg_presence: avgPresence
      },
      rows
    };
  } else if (type === 'score') {
    let teachersQuery = "SELECT uid, full_name, email, division, division_label FROM users WHERE role = 'guru' AND is_deleted = 0";
    let teachersParams: any[] = [];
    if (division !== 'all') {
      teachersQuery += " AND division = ?";
      teachersParams.push(division);
    }
    const teachers = (await c.env.DB.prepare(teachersQuery).bind(...teachersParams).all()).results as any[];

    for (const teacher of teachers) {
      const existingScore = await c.env.DB.prepare(
        "SELECT id FROM teacher_scores WHERE uid = ? AND month = ? AND year = ?"
      ).bind(teacher.uid, month, parseInt(year!)).first();
      if (!existingScore) {
        await recomputeTeacherScoreAndSummary(c.env.DB, teacher.uid as string, month!, parseInt(year!));
      }
    }

    let scoreQuery = `
      SELECT ts.*, u.email 
      FROM teacher_scores ts
      JOIN users u ON ts.uid = u.uid
      WHERE ts.month = ? AND ts.year = ? AND u.is_deleted = 0
    `;
    let scoreParams: any[] = [month, parseInt(year!)];
    if (division !== 'all') {
      scoreQuery += " AND u.division = ?";
      scoreParams.push(division);
    }
    scoreQuery += ` ORDER BY ts.score DESC, ts.total_tepat_waktu DESC, ts.total_terlambat ASC, u.full_name ASC`;

    const sortedScores = (await c.env.DB.prepare(scoreQuery).bind(...scoreParams).all()).results as any[];

    const rows = sortedScores.map((s: any, idx: number) => ({
      no: idx + 1,
      uid: s.uid,
      full_name: s.full_name,
      division: s.division,
      division_label: s.division_label,
      email: s.email,
      tepat_waktu: s.total_tepat_waktu || 0,
      terlambat: s.total_terlambat || 0,
      tidak_hadir: s.total_tidak_hadir || 0,
      izin: s.total_izin || 0,
      sakit: s.total_sakit || 0,
      check_out_missing: s.total_check_out_missing || 0,
      score: s.score || 0,
      predicate: s.predicate || 'Baik'
    }));

    const totalGuru = rows.length;
    let totalScoreSum = 0;
    let highestScore = 0;
    let lowestScore = 100;
    let sangatBaikCount = 0;
    let perluPembinaanCount = 0;
    let totalAlpha = 0;
    let totalTerlambat = 0;

    if (totalGuru > 0) {
      lowestScore = rows[0].score;
      rows.forEach(r => {
        totalScoreSum += r.score;
        if (r.score > highestScore) highestScore = r.score;
        if (r.score < lowestScore) lowestScore = r.score;
        if (r.predicate === 'Sangat Baik') sangatBaikCount++;
        if (r.predicate === 'Perlu Pembinaan' || r.predicate === 'Perhatian Khusus') perluPembinaanCount++;
        totalAlpha += r.tidak_hadir;
        totalTerlambat += r.terlambat;
      });
    } else {
      lowestScore = 0;
    }

    const avgScore = totalGuru > 0 ? Math.round(totalScoreSum / totalGuru) : 0;

    reportData = {
      metadata: {
        report_type: 'score',
        format,
        month,
        year,
        division,
        effective_workdays: effectiveWorkdays,
        holiday_count: holidayCount,
        printed_at: new Date().toISOString(),
        printed_by: (jwt as any).full_name || (jwt as any).email || jwt.email
      },
      summary: {
        avg_score: avgScore,
        highest_score: highestScore,
        lowest_score: lowestScore,
        sangat_baik_count: sangatBaikCount,
        perlu_pembinaan_count: perluPembinaanCount,
        total_tidak_hadir: totalAlpha,
        total_terlambat: totalTerlambat,
        total_guru: totalGuru
      },
      rows
    };
  }

  let calendarQuery = "SELECT * FROM school_calendar";
  let calendarParams: any[] = [];
  if (type === 'daily') {
    calendarQuery += " WHERE date = ?";
    calendarParams.push(date);
  } else {
    calendarQuery += " WHERE date LIKE ?";
    calendarParams.push(`${year}-${month}%`);
  }
  calendarQuery += " ORDER BY date ASC";
  const calItems = (await c.env.DB.prepare(calendarQuery).bind(...calendarParams).all()).results as any[];

  let statusQuery = `
    SELECT ts.*, u.full_name, u.division 
    FROM teacher_special_statuses ts
    JOIN users u ON ts.uid = u.uid
  `;
  let statusParams: any[] = [];
  if (type === 'daily') {
    statusQuery += " WHERE ts.date_start <= ? AND ts.date_end >= ?";
    statusParams.push(date, date);
  } else {
    const prefix = `${year}-${month}`;
    statusQuery += " WHERE (ts.date_start LIKE ? OR ts.date_end LIKE ? OR (ts.date_start <= ? AND ts.date_end >= ?))";
    statusParams.push(`${prefix}%`, `${prefix}%`, `${prefix}-31`, `${prefix}-01`);
  }
  if (division !== 'all') {
    statusQuery += " AND u.division = ?";
    statusParams.push(division);
  }
  statusQuery += " ORDER BY ts.date_start ASC";
  const specItems = (await c.env.DB.prepare(statusQuery).bind(...statusParams).all()).results as any[];

  let eventQuery = "SELECT * FROM official_events";
  let eventParams: any[] = [];
  if (type === 'daily') {
    eventQuery += " WHERE date_start <= ? AND date_end >= ?";
    eventParams.push(date, date);
  } else {
    const prefix = `${year}-${month}`;
    eventQuery += " WHERE (date_start LIKE ? OR date_end LIKE ? OR (date_start <= ? AND date_end >= ?))";
    eventParams.push(`${prefix}%`, `${prefix}%`, `${prefix}-31`, `${prefix}-01`);
  }
  const evItems = (await c.env.DB.prepare(eventQuery).bind(...eventParams).all()).results as any[];

  // Merge calendar calendar_holidays with default Sundays
  const mergedHolidays: any[] = [];
  if (type === 'daily') {
    if (calItems.length > 0) {
      calItems.forEach((c: any) => {
        mergedHolidays.push({
          date: c.date,
          title: c.title,
          type: c.is_workday === 1 ? "Ubah Hari Kerja" : "Hari Libur Sekolah",
          applies_to: c.applies_to || "all",
          is_workday: c.is_workday,
          notes: c.notes || "-"
        });
      });
    } else {
      const parsedDate = new Date(date!);
      if (parsedDate.getDay() === 0) {
        mergedHolidays.push({
          date: date,
          title: "Hari Ahad (Weekend)",
          type: "Weekend",
          applies_to: "all",
          is_workday: 0,
          notes: "-"
        });
      }
    }
  } else {
    const prefix = `${year}-${month}`;
    const daysInMonth = new Date(parseInt(year!), parseInt(month!), 0).getDate();
    
    // First, add all school_calendar items
    calItems.forEach((c: any) => {
      mergedHolidays.push({
        date: c.date,
        title: c.title,
        type: c.is_workday === 1 ? "Ubah Hari Kerja" : "Hari Libur Sekolah",
        applies_to: c.applies_to || "all",
        is_workday: c.is_workday,
        notes: c.notes || "-"
      });
    });
    
    // Second, add default Sundays if not overridden as workday for all divisions
    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${prefix}-${dayStr}`;
      const parsedDate = new Date(dateStr);
      const dayOfWeek = parsedDate.getDay();
      
      if (dayOfWeek === 0) { // Sunday
        const calOverrideForAll = calItems.find((c: any) => c.date === dateStr && c.is_workday === 1 && c.applies_to.toLowerCase() === 'all');
        if (!calOverrideForAll) {
          mergedHolidays.push({
            date: dateStr,
            title: "Hari Ahad (Weekend)",
            type: "Weekend",
            applies_to: "all",
            is_workday: 0,
            notes: "-"
          });
        }
      }
    }
    mergedHolidays.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Filter based on division
  if (division !== 'all') {
    reportData.calendar_holidays = mergedHolidays.filter((h: any) => {
      const app = h.applies_to.toLowerCase();
      return app === 'all' || app === division.toLowerCase();
    });
  } else {
    reportData.calendar_holidays = mergedHolidays;
  }

  reportData.special_statuses = specItems || [];
  reportData.official_events = evItems || [];

  return c.json(reportData);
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
