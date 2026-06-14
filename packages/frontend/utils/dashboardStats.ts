import { AttendanceRecord, UserProfile } from "../types";

export interface AttendanceStats {
  total: number;
  tepat: number;
  terlambat: number;
  izin: number;
  sakit: number;
  alpha: number;
  belum: number;
  sudahMasuk: number;
  libur?: number;
  piketLibur?: number;
  cutiDisetujui?: number;
  tugasSekolah?: number;
  pelatihan?: number;
  rapatGabungan?: number;
}

export function isBelumAbsen(rec?: AttendanceRecord): boolean {
  return !rec || (rec.status === "tidak_hadir" && !rec.check_in_time && !rec.modified_by_admin);
}

export function computeDailyStats(teachers: UserProfile[], records: AttendanceRecord[]): AttendanceStats {
  let tepat = 0;
  let terlambat = 0;
  let izin = 0;
  let sakit = 0;
  let alpha = 0;
  let belum = 0;

  teachers.forEach(t => {
    const r = records.find(x => x.uid === t.uid);
    if (isBelumAbsen(r)) {
      belum++;
    } else if (r?.status === "tepat_waktu") {
      tepat++;
    } else if (r?.status === "terlambat") {
      terlambat++;
    } else if (r?.status === "izin") {
      izin++;
    } else if (r?.status === "sakit") {
      sakit++;
    } else {
      alpha++;
    }
  });

  return {
    total: teachers.length,
    tepat,
    terlambat,
    izin,
    sakit,
    alpha,
    belum,
    sudahMasuk: tepat + terlambat,
  };
}
