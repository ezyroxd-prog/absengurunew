const fs = require('fs');
const path = require('path');

const femalePhotos = [
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1554151228-14d9def656e4?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&q=80&w=150',
];

const malePhotos = [
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&q=80&w=150',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&q=80&w=150',
];

const teacherNames = [
  // TK (mostly Ustadzah) - 8 teachers
  { name: 'Ustadzah Aisyah', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Fatimah', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Khadijah', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Halimah', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Rania', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Laila', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Zainab', gender: 'F', div: 'tk' },
  { name: 'Ustadzah Maryam', gender: 'F', div: 'tk' },

  // SD - 10 teachers
  { name: 'Ustadz Ahmad', gender: 'M', div: 'sd' },
  { name: 'Ustadz Hidayat', gender: 'M', div: 'sd' },
  { name: 'Ustadz Faisal', gender: 'M', div: 'sd' },
  { name: 'Ustadz Yusuf', gender: 'M', div: 'sd' },
  { name: 'Ustadz Luqman', gender: 'M', div: 'sd' },
  { name: 'Ustadz Ridwan', gender: 'M', div: 'sd' },
  { name: 'Ustadzah Sarah', gender: 'F', div: 'sd' },
  { name: 'Ustadzah Aminah', gender: 'F', div: 'sd' },
  { name: 'Ustadzah Safiyyah', gender: 'F', div: 'sd' },
  { name: 'Ustadzah Asma', gender: 'F', div: 'sd' },

  // SMP - 9 teachers
  { name: 'Ustadz Rahmat', gender: 'M', div: 'smp' },
  { name: 'Ustadz Farhan', gender: 'M', div: 'smp' },
  { name: 'Ustadz Ibrahim', gender: 'M', div: 'smp' },
  { name: 'Ustadz Ismail', gender: 'M', div: 'smp' },
  { name: 'Ustadz Zulkifli', gender: 'M', div: 'smp' },
  { name: 'Ustadzah Hajar', gender: 'F', div: 'smp' },
  { name: 'Ustadzah Nabila', gender: 'F', div: 'smp' },
  { name: 'Ustadzah Yasmin', gender: 'F', div: 'smp' },
  { name: 'Ustadzah Balqis', gender: 'F', div: 'smp' },

  // SMA - 8 teachers
  { name: 'Ustadz Abdullah', gender: 'M', div: 'sma' },
  { name: 'Ustadz Syarif', gender: 'M', div: 'sma' },
  { name: 'Ustadz Hamzah', gender: 'M', div: 'sma' },
  { name: 'Ustadz Fadhil', gender: 'M', div: 'sma' },
  { name: 'Ustadz Ihsan', gender: 'M', div: 'sma' },
  { name: 'Ustadz Wildan', gender: 'M', div: 'sma' },
  { name: 'Ustadzah Azizah', gender: 'F', div: 'sma' },
  { name: 'Ustadzah Wardah', gender: 'F', div: 'sma' },
];

const divisionLabels = { tk: 'TK', sd: 'SD', smp: 'SMP', sma: 'SMA' };
const locationNames = {
  tk: 'TK Sekolah Alam Al-Karim',
  sd: 'SD Sekolah Alam Al-Karim',
  smp: 'SMP Sekolah Alam Al-Karim',
  sma: 'SMA Sekolah Alam Al-Karim',
};

const adminHash = '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9';
const guruHash = 'ae81343369944399b70de862dbe75536faa8e44c50ad0a312e380303173f4756';

const profiles = {
  excellent: { lateProb: 0.02, absentProb: 0.0, izinProb: 0.0, sakitProb: 0.01 },
  good: { lateProb: 0.07, absentProb: 0.01, izinProb: 0.01, sakitProb: 0.02 },
  average: { lateProb: 0.20, absentProb: 0.03, izinProb: 0.03, sakitProb: 0.03 },
  poor: { lateProb: 0.45, absentProb: 0.08, izinProb: 0.05, sakitProb: 0.05 },
};

function getProfileType(index) {
  if (index < 5) return 'excellent';
  if (index < 25) return 'good';
  if (index < 32) return 'average';
  return 'poor';
}

function getWeekdaysInMonth(month, year) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count > 0 ? count : 20;
}

// Generate the script
let sql = '';

// Clear existing tables to have a fresh state
sql += 'DELETE FROM attendance;\n';
sql += 'DELETE FROM teacher_scores;\n';
sql += 'DELETE FROM monthly_summaries;\n';
sql += 'DELETE FROM users;\n\n';

// 1. Seed admin
sql += `INSERT INTO users (uid, full_name, email, password, role, phone, is_active, face_descriptor, photo_url, division, division_label, division_location_name, created_at, updated_at) VALUES \n` +
`('admin123', 'Ustadz Al-Karim Admin', 'syeinalifaa@gmail.com', '${adminHash}', 'admin', '0811223344', 1, NULL, NULL, 'sd', 'SD', 'SD Sekolah Alam Al-Karim', '2026-03-01T07:00:00Z', '2026-03-01T07:00:00Z');\n\n`;

// 2. Generate and seed teachers
const teachersList = teacherNames.map((t, idx) => {
  const uid = `guru${idx + 1}`;
  const gender = t.gender;
  const photoList = gender === 'F' ? femalePhotos : malePhotos;
  const photoUrl = photoList[idx % photoList.length];
  const email = `${t.name.toLowerCase().replace(/\s+/g, '.')}@school.id`;
  
  // Make a dummy face descriptor array
  const faceDescriptor = Array.from({ length: 128 }, () => (Math.random() * 0.2 - 0.1).toFixed(2));
  const fdString = `[${faceDescriptor.join(',')}]`;

  return {
    uid,
    fullName: t.name,
    email,
    password: guruHash,
    role: 'guru',
    phone: `0812-9988-${1000 + idx}`,
    isActive: 1,
    faceDescriptor: fdString,
    photoUrl,
    division: t.div,
    divisionLabel: divisionLabels[t.div],
    divisionLocationName: locationNames[t.div],
    profileType: getProfileType(idx),
    index: idx
  };
});

// Write teacher inserts
sql += '-- Seed teachers\n';
sql += 'INSERT INTO users (uid, full_name, email, password, role, phone, is_active, face_descriptor, photo_url, division, division_label, division_location_name, created_at, updated_at) VALUES\n';
const teacherInsertLines = teachersList.map(t => {
  return `('${t.uid}', '${t.fullName}', '${t.email}', '${t.password}', 'guru', '${t.phone}', 1, '${t.faceDescriptor}', '${t.photoUrl}', '${t.division}', '${t.divisionLabel}', '${t.divisionLocationName}', '2026-03-01T07:00:00Z', '2026-03-01T07:00:00Z')`;
});
sql += teacherInsertLines.join(',\n') + ';\n\n';

// 3. Generate attendance records
sql += '-- Seed attendance records\n';

const startYear = 2026;
const months = [3, 4, 5, 6]; // March, April, May, June
const todayStr = '2026-06-12';

// Keep track of statistics to compute teacher_scores and monthly_summaries
const stats = {};

teachersList.forEach(t => {
  stats[t.uid] = {};
});

// Setup random helper
function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const attendanceValues = [];

months.forEach(month => {
  const monthStr = String(month).padStart(2, '0');
  const daysInMonth = new Date(startYear, month, 0).getDate();
  const yearMonth = `${startYear}_${monthStr}`;

  teachersList.forEach(t => {
    stats[t.uid][yearMonth] = {
      tepat_waktu: 0,
      terlambat: 0,
      tidak_hadir: 0,
      izin: 0,
      sakit: 0,
      missing_checkout: 0
    };
  });

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${startYear}-${monthStr}-${dayStr}`;

    // Skip future dates
    if (dateStr > todayStr) continue;

    const dayOfWeek = new Date(startYear, month - 1, d).getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue; // Skip weekends

    teachersList.forEach(t => {
      const prof = profiles[t.profileType];
      const roll = Math.random();
      
      let status = 'tepat_waktu';
      let checkInTime = null;
      let checkOutTime = null;
      let notes = 'Hadir Mandiri';

      if (roll < prof.absentProb) {
        status = 'tidak_hadir';
        notes = 'Alpa / Tanpa Keterangan';
      } else if (roll < prof.absentProb + prof.izinProb) {
        status = 'izin';
        notes = getRandomElement(['Izin Keperluan Keluarga', 'Ada urusan penting', 'Urusan keluarga']);
      } else if (roll < prof.absentProb + prof.izinProb + prof.sakitProb) {
        status = 'sakit';
        notes = getRandomElement(['Sakit demam', 'Sakit flu & batuk', 'Sakit pusing']);
      } else if (roll < prof.absentProb + prof.izinProb + prof.sakitProb + prof.lateProb) {
        status = 'terlambat';
        const lateMin = Math.floor(Math.random() * 45) + 31; // 07:31 to 08:15
        const actualHour = lateMin >= 60 ? 8 : 7;
        const actualMin = lateMin >= 60 ? lateMin - 60 : lateMin;
        checkInTime = `${String(actualHour).padStart(2, '0')}:${String(actualMin).padStart(2, '0')}`;
        checkOutTime = `16:${String(Math.floor(Math.random() * 30)).padStart(2, '0')}`;
        notes = getRandomElement(['Macet di jalan', 'Kesiangan', 'Jalanan padat']);
      } else {
        status = 'tepat_waktu';
        const checkInMin = Math.floor(Math.random() * 40) + 50; // 06:50 to 07:29
        const actualHour = checkInMin >= 60 ? 7 : 6;
        const actualMin = checkInMin >= 60 ? checkInMin - 60 : checkInMin;
        checkInTime = `${String(actualHour).padStart(2, '0')}:${String(actualMin).padStart(2, '0')}`;
        
        // Randomly simulate missing check-out for 1% of normal attendance
        if (Math.random() < 0.01) {
          checkOutTime = null;
          notes = 'Lupa Check-Out';
        } else {
          checkOutTime = `16:${String(Math.floor(Math.random() * 30)).padStart(2, '0')}`;
          notes = 'Hadir tepat waktu';
        }
      }

      // Track stats for monthly computing
      const mStats = stats[t.uid][yearMonth];
      if (status === 'tepat_waktu') {
        mStats.tepat_waktu++;
        if (!checkOutTime) mStats.missing_checkout++;
      }
      else if (status === 'terlambat') {
        mStats.terlambat++;
        if (!checkOutTime) mStats.missing_checkout++;
      }
      else if (status === 'tidak_hadir') mStats.tidak_hadir++;
      else if (status === 'izin') mStats.izin++;
      else if (status === 'sakit') mStats.sakit++;

      // Write attendance insert values
      const attId = `${t.uid}_${dateStr}`;
      const hasCheckIn = checkInTime !== null;
      const checkInVal = hasCheckIn ? `'${checkInTime}'` : 'NULL';
      const checkOutVal = checkOutTime !== null ? `'${checkOutTime}'` : 'NULL';
      const latVal = hasCheckIn ? (-6.2021 + (Math.random() * 0.0004 - 0.0002)).toFixed(4) : 'NULL';
      const lngVal = hasCheckIn ? (106.7941 + (Math.random() * 0.0004 - 0.0002)).toFixed(4) : 'NULL';
      const faceVerifiedIn = hasCheckIn ? 1 : 0;
      const faceVerifiedOut = (hasCheckIn && checkOutTime !== null) ? 1 : 0;
      const withinArea = hasCheckIn ? 1 : 0;
      const createdStr = `${dateStr}T${checkInTime || '09:00'}:00Z`;
      const updatedStr = `${dateStr}T${checkOutTime || checkInTime || '09:00'}:00Z`;

      attendanceValues.push(`('${attId}', '${t.uid}', '${dateStr}', '${t.division}', '${t.divisionLocationName}', ${checkInVal}, ${checkOutVal}, ${latVal}, ${lngVal}, ${latVal}, ${lngVal}, ${faceVerifiedIn}, ${faceVerifiedOut}, ${withinArea}, '${status}', '${notes}', '${createdStr}', '${updatedStr}')`);
    });
  }
});

// Write attendance insertions in chunks to avoid single SQL line limits
const chunkSize = 200;
for (let i = 0; i < attendanceValues.length; i += chunkSize) {
  const chunk = attendanceValues.slice(i, i + chunkSize);
  sql += `INSERT INTO attendance (id, uid, date, division, location_name, check_in_time, check_out_time, lat_in, lng_in, lat_out, lng_out, face_verified_in, face_verified_out, is_within_area, status, notes, created_at, updated_at) VALUES\n` + chunk.join(',\n') + ';\n\n';
}

// 4. Generate teacher_scores & monthly_summaries
sql += '-- Seed teacher scores and monthly summaries\n';

const scoreValues = [];
const summaryValues = [];

months.forEach(month => {
  const monthStr = String(month).padStart(2, '0');
  const yearMonth = `${startYear}_${monthStr}`;
  const totalWorkDays = getWeekdaysInMonth(month, startYear);

  teachersList.forEach(t => {
    const s = stats[t.uid][yearMonth];
    
    // Score calculation
    let score = 100;
    score -= s.terlambat * 3;
    score -= s.tidak_hadir * 8;
    score -= s.izin * 2;
    score -= s.sakit * 1;
    score -= s.missing_checkout * 1;
    score = Math.max(1, Math.min(100, score));

    let predicate = 'Baik';
    if (score >= 90) predicate = 'Sangat Baik';
    else if (score >= 80) predicate = 'Baik';
    else if (score >= 70) predicate = 'Cukup';
    else if (score >= 60) predicate = 'Perlu Pembinaan';
    else predicate = 'Perhatian Khusus';

    const totalAttended = s.tepat_waktu + s.terlambat;
    const attendance_percentage = totalWorkDays > 0 ? Math.round((totalAttended / totalWorkDays) * 100) : 0;
    const punctuality_percentage = totalAttended > 0 ? Math.round((s.tepat_waktu / totalAttended) * 100) : 0;

    const scoreId = `${t.uid}_${startYear}_${monthStr}`;
    const nowStr = new Date().toISOString();

    scoreValues.push(`('${scoreId}', '${t.uid}', '${t.fullName}', '${t.division}', '${t.divisionLabel}', '${monthStr}', ${startYear}, ${totalWorkDays}, ${s.tepat_waktu}, ${s.terlambat}, ${s.tidak_hadir}, ${s.izin}, ${s.sakit}, ${s.missing_checkout}, ${attendance_percentage}, ${punctuality_percentage}, ${score}, '${predicate}', 'Generated automatically', '${nowStr}', '${nowStr}')`);

    const rekapId = `${t.uid}_${startYear}_${monthStr}`;
    summaryValues.push(`('${rekapId}', '${t.uid}', '${monthStr}', ${startYear}, ${s.tepat_waktu}, ${s.terlambat}, ${s.tidak_hadir}, ${totalWorkDays}, '${nowStr}', '${nowStr}')`);
  });
});

// Insert scores
sql += `INSERT INTO teacher_scores (id, uid, full_name, division, division_label, month, year, total_work_days, total_tepat_waktu, total_terlambat, total_tidak_hadir, total_izin, total_sakit, total_check_out_missing, attendance_percentage, punctuality_percentage, score, predicate, notes, generated_at, updated_at) VALUES\n` + scoreValues.join(',\n') + ';\n\n';

// Insert summaries
sql += `INSERT INTO monthly_summaries (rekapId, uid, month, year, total_hadir, total_terlambat, total_tidak_hadir, total_hari_kerja, created_at, updated_at) VALUES\n` + summaryValues.join(',\n') + ';\n\n';

// Write SQL output to seed_dummy.sql
fs.writeFileSync(path.join(__dirname, 'seed_dummy.sql'), sql);
console.log('Successfully generated seed_dummy.sql!');
