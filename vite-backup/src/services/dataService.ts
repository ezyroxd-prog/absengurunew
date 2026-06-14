import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  serverTimestamp 
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, isConfigured, auth } from "./firebase";
import { UserProfile, AttendanceRecord, AttendanceStatus, MonthlySummary } from "../types";
import { getJakartaDateString, getJakartaTimeString, determineAttendanceStatus, getJakartaDateComponents, timeStringToMinutes } from "../utils/dateUtils";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
    },
    operationType,
    path
  };
  console.error('Firestore Error details: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ==========================================
// LOCAL STORAGE DEMO SEED AND FALLBACK DATA
// ==========================================

const DEFAULT_USERS: UserProfile[] = [
  {
    uid: "admin123",
    full_name: "Ustadz Al-Karim Admin",
    email: "syeinalifaa@gmail.com",
    role: "admin",
    phone: "0811223344",
    is_active: true,
    created_at: "2025-06-01T07:00:00Z",
    updated_at: "2025-06-01T07:00:00Z"
  },
  {
    uid: "guru1",
    full_name: "Ustadzah Sarah",
    email: "sarah.alquran@school.id",
    role: "guru",
    phone: "0812-3456-7890",
    is_active: true,
    photo_url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=300",
    face_descriptor: Array.from({ length: 128 }, (_, i) => Math.sin(i / 10)),
    created_at: "2025-06-01T07:00:00Z",
    updated_at: "2025-06-01T07:00:00Z"
  },
  {
    uid: "guru2",
    full_name: "Ustadz Ahmad",
    email: "ahmad.fathoni@school.id",
    role: "guru",
    phone: "0811-2233-4455",
    is_active: true,
    photo_url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=300",
    face_descriptor: Array.from({ length: 128 }, (_, i) => Math.cos(i / 10)),
    created_at: "2025-06-02T08:00:00Z",
    updated_at: "2025-06-02T08:00:00Z"
  }
];

const DEFAULT_ATTENDANCES: AttendanceRecord[] = [
  // Attendance history seeds
  {
    id: "att_1",
    uid: "guru1",
    date: "2025-06-09",
    check_in_time: "07:15",
    check_out_time: "16:05",
    lat_in: -6.2021,
    lng_in: 106.7941,
    lat_out: -6.2021,
    lng_out: 106.7941,
    face_verified_in: true,
    face_verified_out: true,
    is_within_area: true,
    status: "tepat_waktu",
    notes: "Hadir tepat waktu",
    created_at: "2025-06-09T07:15:00Z",
    updated_at: "2025-06-09T16:05:00Z"
  },
  {
    id: "att_2",
    uid: "guru1",
    date: "2025-06-10",
    check_in_time: "07:45",
    check_out_time: "16:00",
    lat_in: -6.2022,
    lng_in: 106.7942,
    lat_out: -6.2021,
    lng_out: 106.7941,
    face_verified_in: true,
    face_verified_out: true,
    is_within_area: true,
    status: "terlambat",
    notes: "Macet di jalan",
    created_at: "2025-06-10T07:45:00Z",
    updated_at: "2025-06-10T16:00:00Z"
  },
  {
    id: "att_3",
    uid: "guru2",
    date: "2025-06-10",
    check_in_time: "07:20",
    check_out_time: "16:15",
    lat_in: -6.2020,
    lng_in: 106.7940,
    lat_out: -6.2021,
    lng_out: 106.7941,
    face_verified_in: true,
    face_verified_out: true,
    is_within_area: true,
    status: "tepat_waktu",
    notes: "Lancar",
    created_at: "2025-06-10T07:20:00Z",
    updated_at: "2025-06-10T16:15:00Z"
  },
  {
    id: "att_4",
    uid: "guru1",
    date: "2025-06-11",
    status: "tidak_hadir",
    notes: "Alpa / Tanpa Keterangan",
    created_at: "2025-06-11T09:01:00Z",
    updated_at: "2025-06-11T09:01:00Z"
  },
  {
    id: "att_5",
    uid: "guru2",
    date: "2025-06-11",
    check_in_time: "07:28",
    check_out_time: "16:02",
    lat_in: -6.2019,
    lng_in: 106.7941,
    lat_out: -6.2021,
    lng_out: 106.7941,
    face_verified_in: true,
    face_verified_out: true,
    is_within_area: true,
    status: "tepat_waktu",
    created_at: "2025-06-11T07:28:00Z",
    updated_at: "2025-06-11T16:02:00Z"
  }
];

function initLocalStorage() {
  if (!localStorage.getItem("absen_users")) {
    localStorage.setItem("absen_users", JSON.stringify(DEFAULT_USERS));
  }
  if (!localStorage.getItem("absen_attendance")) {
    localStorage.setItem("absen_attendance", JSON.stringify(DEFAULT_ATTENDANCES));
  }
}

initLocalStorage();

// ==========================================
// CORE DATA SERVICES IMPLEMENTATION
// ==========================================

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (isConfigured) {
    const p = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      return null;
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, p);
      return null;
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    return users.find(u => u.uid === uid) || null;
  }
}

export async function getAllTeachers(): Promise<UserProfile[]> {
  if (isConfigured) {
    const p = "users";
    try {
      const q = query(collection(db, "users"), where("role", "==", "guru"));
      const snap = await getDocs(q);
      const res: UserProfile[] = [];
      snap.forEach(docSnap => {
        res.push(docSnap.data() as UserProfile);
      });
      return res;
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, p);
      return [];
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    return users.filter(u => u.role === "guru");
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  if (isConfigured) {
    const p = `users/${profile.uid}`;
    try {
      await setDoc(doc(db, "users", profile.uid), {
        ...profile,
        updated_at: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, p);
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const idx = users.findIndex(u => u.uid === profile.uid);
    if (idx > -1) {
      users[idx] = { ...users[idx], ...profile, updated_at: new Date().toISOString() };
    } else {
      users.push({ ...profile, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    localStorage.setItem("absen_users", JSON.stringify(users));
  }
}

/**
 * Toggles a teacher's activity status (Aktif / Nonaktif)
 */
export async function setTeacherActiveStatus(uid: string, isActive: boolean): Promise<void> {
  if (isConfigured) {
    const p = `users/${uid}`;
    try {
      await updateDoc(doc(db, "users", uid), {
        is_active: isActive,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, p);
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const idx = users.findIndex(u => u.uid === uid);
    if (idx > -1) {
      users[idx].is_active = isActive;
      users[idx].updated_at = new Date().toISOString();
      localStorage.setItem("absen_users", JSON.stringify(users));
    }
  }
}

/**
 * Upload image and return file URL (Storage for real Firebase, base64 dataURL for fallback)
 */
export async function uploadTeacherFacePhoto(uid: string, file: File): Promise<string> {
  if (isConfigured) {
    try {
      const fileRef = ref(storage, `teachers/${uid}/${file.name}`);
      const uploadResult = await uploadBytes(fileRef, file);
      const downloadUrl = await getDownloadURL(uploadResult.ref);
      return downloadUrl;
    } catch (e) {
      console.error("Firebase Storage Upload failed, using dataURI scheme fallback", e);
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }
  } else {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  }
}

/**
 * Retrieve attendance for a given Date (YYYY-MM-DD)
 */
export async function getDailyAttendance(dateString: string): Promise<AttendanceRecord[]> {
  if (isConfigured) {
    const p = "attendance";
    try {
      let q;
      if (auth.currentUser) {
        const profile = await getUserProfile(auth.currentUser.uid);
        if (profile && profile.role === "admin") {
          q = query(collection(db, "attendance"), where("date", "==", dateString));
        } else {
          // Standard teachers only query their own record to satisfy security rule requirements
          q = query(
            collection(db, "attendance"),
            where("uid", "==", auth.currentUser.uid),
            where("date", "==", dateString)
          );
        }
      } else {
        q = query(collection(db, "attendance"), where("date", "==", dateString));
      }
      const snap = await getDocs(q);
      const res: AttendanceRecord[] = [];
      snap.forEach(docSnap => {
        res.push(docSnap.data() as AttendanceRecord);
      });
      return res;
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, p);
      return [];
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    return attendances.filter(a => a.date === dateString);
  }
}

/**
 * Retrieve comprehensive attendance logs with automatic late checks and absence padding.
 * - For past dates, active teachers with no record are marked as 'tidak_hadir'.
 * - After 09:00 today, active teachers with no record appear as 'tidak_hadir'.
 */
export async function getDailyAttendanceWithAbsencePadding(dateString: string): Promise<{
  teachers: UserProfile[];
  records: AttendanceRecord[];
}> {
  const teachers = await getAllTeachers();
  const activeTeachers = teachers.filter(t => t.is_active);
  const rawRecords = await getDailyAttendance(dateString);
  
  const todayStr = getJakartaDateString();
  const timeNowStr = getJakartaTimeString();
  
  // Decide whether to auto-pad missing records as 'tidak_hadir'.
  // Trigger after 09:00 representing the Late Limit check-in end hour.
  const isPastDate = dateString < todayStr;
  const isTodayAfterLimit = dateString === todayStr && timeNowStr > "09:00";
  
  const finalRecords: AttendanceRecord[] = [...rawRecords];
  
  activeTeachers.forEach(teacher => {
    const exist = rawRecords.find(r => r.uid === teacher.uid);
    if (!exist) {
      if (isPastDate || isTodayAfterLimit) {
        // Build auto attendance entry representing 'tidak_hadir'
        const paddedRecord: AttendanceRecord = {
          id: `padded_${teacher.uid}_${dateString}`,
          uid: teacher.uid,
          date: dateString,
          status: "tidak_hadir",
          notes: "Tanpa keterangan (Sistem)",
          created_at: `${dateString}T09:01:00Z`,
          updated_at: `${dateString}T09:01:00Z`
        };
        finalRecords.push(paddedRecord);
      }
    }
  });
  
  return {
    teachers: activeTeachers,
    records: finalRecords
  };
}

/**
 * Save / Update standard check-in.
 */
export async function performCheckIn(
  uid: string, 
  lat: number, 
  lng: number, 
  faceVerified: boolean, 
  isWithinGeo: boolean
): Promise<AttendanceRecord> {
  const dateStr = getJakartaDateString();
  const timeStr = getJakartaTimeString();
  
  // before 07:30 = tepat_waktu, 07:30 and after = terlambat
  const checkInMinutes = timeStringToMinutes(timeStr);
  const limitMinutes = timeStringToMinutes("07:30");
  const status = checkInMinutes < limitMinutes ? "tepat_waktu" : "terlambat";

  const user = await getUserProfile(uid);
  const division = user?.division || "sd";
  const divisionLocationName = user?.division_location_name || "SD Sekolah Alam Al-Karim";

  const attId = `${uid}_${dateStr}`;
  
  const localRecord: AttendanceRecord = {
    id: attId,
    uid,
    date: dateStr,
    division,
    location_name: divisionLocationName,
    check_in_time: timeStr,
    lat_in: lat,
    lng_in: lng,
    face_verified_in: faceVerified,
    is_within_area: isWithinGeo,
    status,
    notes: faceVerified && isWithinGeo ? "Hadir Mandiri" : "Butuh konfirmasi admin",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (isConfigured) {
    const p = `attendance/${attId}`;
    try {
      await setDoc(doc(db, "attendance", attId), {
        id: attId,
        uid,
        date: dateStr,
        division,
        location_name: divisionLocationName,
        check_in_time: timeStr,
        lat_in: lat,
        lng_in: lng,
        face_verified_in: faceVerified,
        is_within_area: isWithinGeo,
        status,
        notes: faceVerified && isWithinGeo ? "Hadir Mandiri" : "Butuh konfirmasi admin",
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, p);
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    const idx = attendances.findIndex(a => a.id === attId);
    if (idx > -1) {
      attendances[idx] = { ...attendances[idx], ...localRecord };
    } else {
      attendances.push(localRecord);
    }
    localStorage.setItem("absen_attendance", JSON.stringify(attendances));
  }
  
  await triggerMonthlySummaryUpdate(uid, dateStr);
  await updateMonthlyScoreForDate(uid, dateStr);
  return localRecord;
}

/**
 * Save / Update standard check-out.
 */
export async function performCheckOut(
  uid: string,
  lat: number,
  lng: number,
  faceVerified: boolean,
  isWithinGeo: boolean
): Promise<AttendanceRecord> {
  const dateStr = getJakartaDateString();
  const timeStr = getJakartaTimeString();
  const attId = `${uid}_${dateStr}`;
  
  let record: AttendanceRecord;
  let existingRecord: AttendanceRecord | undefined;
  
  if (isConfigured) {
    const p = `attendance/${attId}`;
    try {
      const docSnap = await getDoc(doc(db, "attendance", attId));
      if (docSnap.exists()) {
        existingRecord = docSnap.data() as AttendanceRecord;
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, p);
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    existingRecord = attendances.find(a => a.id === attId);
  }

  if (!existingRecord) {
    throw new Error("Anda harus melakukan Check-In terlebih dahulu hari ini.");
  }

  record = {
    ...existingRecord,
    check_out_time: timeStr,
    lat_out: lat,
    lng_out: lng,
    face_verified_out: faceVerified,
    is_within_area: existingRecord.is_within_area && isWithinGeo, // Must be true in both is_within_area if strict
    updated_at: new Date().toISOString()
  };

  if (isConfigured) {
    const p = `attendance/${attId}`;
    try {
      await updateDoc(doc(db, "attendance", attId), {
        check_out_time: timeStr,
        lat_out: lat,
        lng_out: lng,
        face_verified_out: faceVerified,
        is_within_area: existingRecord.is_within_area && isWithinGeo,
        updated_at: serverTimestamp()
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, p);
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    const idx = attendances.findIndex(a => a.id === attId);
    if (idx > -1) {
      attendances[idx] = record;
    } else {
      attendances.push(record);
    }
    localStorage.setItem("absen_attendance", JSON.stringify(attendances));
  }
  
  await triggerMonthlySummaryUpdate(uid, dateStr);
  await updateMonthlyScoreForDate(uid, dateStr);
  return record;
}

/**
 * Admin manual attendance adjustment.
 */
export async function adminModifyAttendance(
  recordId: string,
  uid: string,
  date: string,
  newStatus: AttendanceStatus,
  checkIn: string,
  checkOut: string,
  notes: string
): Promise<void> {
  const patch: Partial<AttendanceRecord> = {
    status: newStatus,
    check_in_time: checkIn || undefined,
    check_out_time: checkOut || undefined,
    notes,
    modified_by_admin: true,
    modified_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (isConfigured) {
    const p = `attendance/${recordId}`;
    try {
      // Check if it exists or needs to be set fresh
      const docRef = doc(db, "attendance", recordId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        await updateDoc(docRef, {
          status: newStatus,
          check_in_time: checkIn || null,
          check_out_time: checkOut || null,
          notes,
          modified_by_admin: true,
          modified_at: serverTimestamp(),
          updated_at: serverTimestamp()
        });
      } else {
        const fullRecord: AttendanceRecord = {
          id: recordId,
          uid,
          date,
          status: newStatus,
          check_in_time: checkIn || undefined,
          check_out_time: checkOut || undefined,
          notes,
          modified_by_admin: true,
          modified_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        await setDoc(docRef, {
          id: recordId,
          uid,
          date,
          status: newStatus,
          check_in_time: checkIn || null,
          check_out_time: checkOut || null,
          notes,
          modified_by_admin: true,
          modified_at: serverTimestamp(),
          created_at: serverTimestamp(),
          updated_at: serverTimestamp()
        });
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, p);
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    const idx = attendances.findIndex(a => a.id === recordId);
    if (idx > -1) {
      attendances[idx] = { ...attendances[idx], ...patch, updated_at: new Date().toISOString() };
    } else {
      const fullRecord: AttendanceRecord = {
        id: recordId,
        uid,
        date,
        status: newStatus,
        check_in_time: checkIn || undefined,
        check_out_time: checkOut || undefined,
        notes,
        modified_by_admin: true,
        modified_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      attendances.push(fullRecord);
    }
    localStorage.setItem("absen_attendance", JSON.stringify(attendances));
  }
  
  await triggerMonthlySummaryUpdate(uid, date);
  await updateMonthlyScoreForDate(uid, date);
}

/**
 * Count active workdays (weekdays) in a specific month and year.
 */
export function getWeekdaysInMonth(month: number, year: number): number {
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) { // Skip Saturday and Sunday
      count++;
    }
  }
  return count > 0 ? count : 20; // fallback
}

/**
 * Load all stored teacher scores from database/storage.
 */
export async function getAllTeacherScores(month: string, year: number): Promise<any[]> {
  if (isConfigured) {
    try {
      const snap = await getDocs(collection(db, "teacher_scores"));
      const res: any[] = [];
      snap.forEach(d => {
        const item = d.data();
        if (item.month === month && item.year === year) {
          res.push(item);
        }
      });
      return res;
    } catch (e) {
      console.error("Error loading scores:", e);
      return [];
    }
  } else {
    const allScores: any[] = JSON.parse(localStorage.getItem("teacher_scores") || "[]");
    return allScores.filter(s => s.month === month && s.year === year);
  }
}

/**
 * Fetch a single teacher score for a specific month.
 */
export async function getTeacherScore(uid: string, month: string, year: number): Promise<any | null> {
  const scoreId = `${uid}_${year}_${month}`;
  if (isConfigured) {
    try {
      const snap = await getDoc(doc(db, "teacher_scores", scoreId));
      if (snap.exists()) {
        return snap.data();
      }
    } catch (e) {
      console.error("Error fetching score:", e);
    }
  } else {
    const allScores: any[] = JSON.parse(localStorage.getItem("teacher_scores") || "[]");
    return allScores.find(s => s.id === scoreId) || null;
  }
  return null;
}

/**
 * Generate score for a single teacher in a specific month & year.
 */
export async function generateMonthlyTeacherScore(uid: string, month: string, year: number): Promise<any | null> {
  const teacher = await getUserProfile(uid);
  if (!teacher) return null;

  const prefix = `${year}-${month}`;
  let records: AttendanceRecord[] = [];

  if (isConfigured) {
    try {
      const q = query(collection(db, "attendance"), where("uid", "==", uid));
      const snap = await getDocs(q);
      snap.forEach(docSnap => {
        const data = docSnap.data() as AttendanceRecord;
        if (data.date.startsWith(prefix)) {
          records.push(data);
        }
      });
    } catch (e) {
      console.error("Error fetching for scoring:", e);
    }
  } else {
    const allAtt = JSON.parse(localStorage.getItem("absen_attendance") || "[]") as AttendanceRecord[];
    records = allAtt.filter(r => r.uid === uid && r.date.startsWith(prefix));
  }

  const totalWorkDays = getWeekdaysInMonth(parseInt(month), year);

  let tepatWaktuCount = 0;
  let terlambatCount = 0;
  let tidakHadirCount = 0;
  let izinCount = 0;
  let sakitCount = 0;
  let missingCheckOutCount = 0;

  const todayStr = getJakartaDateString();
  const timeNowStr = getJakartaTimeString();

  const daysInMonth = new Date(year, parseInt(month), 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dayDateStr = `${year}-${month}-${String(d).padStart(2, '0')}`;
    
    // check if it's weekday
    const dateObj = new Date(year, parseInt(month) - 1, d);
    const dayOfWeek = dateObj.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    // Is it in the future? If yes, don't score.
    if (dayDateStr > todayStr) continue;

    const r = records.find(rec => rec.date === dayDateStr);
    if (r) {
      if (r.status === "tepat_waktu") {
        tepatWaktuCount++;
      } else if (r.status === "terlambat") {
        terlambatCount++;
      } else if (r.status === "tidak_hadir") {
        tidakHadirCount++;
      } else if (r.status === "izin") {
        izinCount++;
      } else if (r.status === "sakit") {
        sakitCount++;
      }

      // Missing check-out check: check_in_time exists, no check_out_time, status is not "tidak_hadir", "izin", "sakit"
      const isToday = dayDateStr === todayStr;
      if (r.check_in_time && !r.check_out_time && r.status !== "tidak_hadir" && r.status !== "izin" && r.status !== "sakit") {
        if (!isToday || (isToday && timeNowStr > "17:00")) {
          missingCheckOutCount++;
        }
      }
    } else {
      const isPast = dayDateStr < todayStr;
      const isTodayAfterLimit = dayDateStr === todayStr && timeNowStr > "09:00";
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

  let predicate = "Baik";
  if (score >= 90) {
    predicate = "Sangat Baik";
  } else if (score >= 80) {
    predicate = "Baik";
  } else if (score >= 70) {
    predicate = "Cukup";
  } else if (score >= 60) {
    predicate = "Perlu Pembinaan";
  } else {
    predicate = "Perhatian Khusus";
  }

  const totalAttended = tepatWaktuCount + terlambatCount;
  const attendance_percentage = totalWorkDays > 0 ? Math.round((totalAttended / totalWorkDays) * 100) : 0;
  const punctuality_percentage = totalAttended > 0 ? Math.round((tepatWaktuCount / totalAttended) * 100) : 0;

  const scoreId = `${uid}_${year}_${month}`;
  const scorePayload = {
    id: scoreId,
    uid,
    full_name: teacher.full_name,
    division: teacher.division || null,
    division_label: teacher.division_label || null,
    month,
    year,
    total_work_days: totalWorkDays,
    total_tepat_waktu: tepatWaktuCount,
    total_terlambat: terlambatCount,
    total_tidak_hadir: tidakHadirCount,
    total_izin: izinCount,
    total_sakit: sakitCount,
    total_check_out_missing: missingCheckOutCount,
    attendance_percentage,
    punctuality_percentage,
    score,
    predicate,
    notes: `Skor di-generate otomatis`,
    generated_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (isConfigured) {
    const p = `teacher_scores/${scoreId}`;
    try {
      await setDoc(doc(db, "teacher_scores", scoreId), scorePayload);
    } catch (e) {
      console.error("Error saving teacher score document:", e);
    }
  } else {
    const allScores: any[] = JSON.parse(localStorage.getItem("teacher_scores") || "[]");
    const idx = allScores.findIndex(s => s.id === scoreId);
    if (idx > -1) {
      allScores[idx] = scorePayload;
    } else {
      allScores.push(scorePayload);
    }
    localStorage.setItem("teacher_scores", JSON.stringify(allScores));
  }

  return scorePayload;
}

/**
 * Generate monthly score for all active teachers in a specific month & year.
 */
export async function generateAllTeacherScores(month: string, year: number): Promise<void> {
  const teachers = await getAllTeachers();
  for (const t of teachers) {
    await generateMonthlyTeacherScore(t.uid, month, year);
  }
}

/**
 * Force update score trigger helper.
 */
export async function updateMonthlyScoreForTeacher(uid: string, month: string, year: number): Promise<void> {
  await generateMonthlyTeacherScore(uid, month, year);
}

/**
 * Update score based on dynamic date.
 */
export async function updateMonthlyScoreForDate(uid: string, dateStr: string): Promise<void> {
  if (!dateStr) return;
  const [yearStr, monthStr] = dateStr.split('-');
  const year = parseInt(yearStr);
  await updateMonthlyScoreForTeacher(uid, monthStr, year);
}

/**
 * Retrieve personal attendance history for a single teacher filtered by MM and YYYY.
 */
export async function getTeacherHistory(uid: string, month: string, year: number): Promise<AttendanceRecord[]> {
  if (isConfigured) {
    const p = "attendance";
    try {
      const q = query(
        collection(db, "attendance"), 
        where("uid", "==", uid)
      );
      const snap = await getDocs(q);
      const res: AttendanceRecord[] = [];
      snap.forEach(docSnap => {
        const record = docSnap.data() as AttendanceRecord;
        if (record.date.startsWith(`${year}-${month}`)) {
          res.push(record);
        }
      });
      return res.sort((a,b) => b.date.localeCompare(a.date));
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, p);
      return [];
    }
  } else {
    const attendances: AttendanceRecord[] = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
    return attendances
      .filter(a => a.uid === uid && a.date.startsWith(`${year}-${month}`))
      .sort((a,b) => b.date.localeCompare(a.date));
  }
}

/**
 * Aggregates monthly summary reports dynamically for the Rekap page view.
 */
export async function getMonthlySummaries(month: string, year: number): Promise<any[]> {
  const teachers = await getAllTeachers();
  let allRecords: AttendanceRecord[] = [];

  if (isConfigured) {
    const p = "attendance";
    try {
      const snap = await getDocs(collection(db, "attendance"));
      snap.forEach(docSnap => {
        allRecords.push(docSnap.data() as AttendanceRecord);
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, p);
    }
  } else {
    allRecords = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
  }

  const prefix = `${year}-${month}`;
  const monthlyScores = await getAllTeacherScores(month, year);

  return teachers.map(teacher => {
    const records = allRecords.filter(r => r.uid === teacher.uid && r.date.startsWith(prefix));
    
    const tepat_waktu = records.filter(r => r.status === "tepat_waktu").length;
    const terlambat = records.filter(r => r.status === "terlambat").length;
    const izin = records.filter(r => r.status === "izin").length;
    const sakit = records.filter(r => r.status === "sakit").length;
    const tidak_hadir = records.filter(r => r.status === "tidak_hadir").length;

    const working_days = 20; // Default Standard month workdays representational base
    const presence_days = tepat_waktu + terlambat;
    const presence_percentage = working_days > 0 ? Math.round((presence_days / working_days) * 100) : 0;
    const on_time_percentage = presence_days > 0 ? Math.round((tepat_waktu / presence_days) * 100) : 0;

    const scoreDoc = monthlyScores.find(s => s.uid === teacher.uid);

    return {
      rekapId: `${teacher.uid}_${year}_${month}`,
      uid: teacher.uid,
      full_name: teacher.full_name,
      email: teacher.email,
      division: teacher.division || null,
      division_label: teacher.division_label || null,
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
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  });
}

/**
 * Enables or disables a user profile in the database.
 */
export async function toggleUserActive(uid: string, is_active: boolean): Promise<void> {
  if (isConfigured) {
    const p = `users/${uid}`;
    try {
      await updateDoc(doc(db, "users", uid), {
        is_active,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, p);
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const idx = users.findIndex(u => u.uid === uid);
    if (idx > -1) {
      users[idx] = {
        ...users[idx],
        is_active,
        updated_at: new Date().toISOString()
      };
      localStorage.setItem("absen_users", JSON.stringify(users));
    }
  }
}

/**
 * Triggers monthly summary computations upon logs modification.
 */
export async function triggerMonthlySummaryUpdate(uid: string, dateStr: string): Promise<void> {
  const [yearStr, monthStr] = dateStr.split('-');
  const yearNum = parseInt(yearStr);
  
  let records: AttendanceRecord[] = [];
  if (isConfigured) {
    try {
      const q = query(collection(db, "attendance"), where("uid", "==", uid));
      const snap = await getDocs(q);
      snap.forEach(d => {
        records.push(d.data() as AttendanceRecord);
      });
    } catch (e) {
      console.warn("Silent rekap calculation failure:", e);
    }
  } else {
    records = JSON.parse(localStorage.getItem("absen_attendance") || "[]");
  }

  // Filter logs for this specific month & year
  const filtered = records.filter(r => r.uid === uid && r.date.startsWith(`${yearStr}-${monthStr}`));
  
  const totalHadir = filtered.filter(f => f.status === "tepat_waktu").length;
  const totalTerlambat = filtered.filter(f => f.status === "terlambat").length;
  const totalTidakHadir = filtered.filter(f => f.status === "tidak_hadir").length;
  // A standard month typically has 20-22 weekdays.
  const totalHariKerja = filtered.length || 20;

  const rekapId = `${uid}_${yearStr}_${monthStr}`;
  const rekap: MonthlySummary = {
    rekapId,
    uid,
    month: monthStr,
    year: yearNum,
    total_hadir: totalHadir,
    total_terlambat: totalTerlambat,
    total_tidak_hadir: totalTidakHadir,
    total_hari_kerja: totalHariKerja,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (isConfigured) {
    const p = `rekap_bulanan/${rekapId}`;
    try {
      await setDoc(doc(db, "rekap_bulanan", rekapId), rekap);
    } catch (e) {
      console.warn("Failed saving raw monthly summary rekap", e);
    }
  } else {
    const rekaps: MonthlySummary[] = JSON.parse(localStorage.getItem("absen_rekap") || "[]");
    const idx = rekaps.findIndex(r => r.rekapId === rekapId);
    if (idx > -1) {
      rekaps[idx] = rekap;
    } else {
      rekaps.push(rekap);
    }
    localStorage.setItem("absen_rekap", JSON.stringify(rekaps));
  }
}
