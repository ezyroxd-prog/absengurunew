export type UserRole = "admin" | "guru";

export interface UserProfile {
  uid: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  is_active: boolean;
  face_descriptor?: number[]; // 128 numbers
  photo_url?: string;
  password?: string; // Optional simulated password for demo mode
  division?: "tk" | "sd" | "smp" | "sma"; // tk, sd, smp, sma
  division_label?: string; // TK, SD, SMP, SMA
  division_location_name?: string;
  is_deleted?: boolean;
  deleted_at?: string;
  deleted_by?: string;
  created_at: string;
  updated_at: string;
}

export type AttendanceStatus = "tepat_waktu" | "terlambat" | "tidak_hadir" | "izin" | "sakit";

export interface AttendanceRecord {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  division?: string;
  location_name?: string;
  check_in_time?: string; // HH:mm
  check_out_time?: string; // HH:mm
  lat_in?: number;
  lng_in?: number;
  lat_out?: number;
  lng_out?: number;
  face_verified_in?: boolean;
  face_verified_out?: boolean;
  is_within_area?: boolean;
  status: AttendanceStatus;
  notes?: string;
  modified_by_admin?: boolean;
  modified_at?: string;
  created_at: string;
  updated_at: string;
}

export interface TeacherScore {
  id: string; // uid_YYYY_MM
  uid: string;
  full_name: string;
  division?: "tk" | "sd" | "smp" | "sma";
  division_label?: string;
  month: string; // MM
  year: number;
  total_work_days: number;
  total_tepat_waktu: number;
  total_terlambat: number;
  total_tidak_hadir: number;
  total_izin: number;
  total_sakit: number;
  total_check_out_missing: number;
  attendance_percentage: number;
  punctuality_percentage: number;
  score: number;
  predicate: string;
  notes?: string;
  generated_at: string;
  updated_at: string;
}

export interface MonthlySummary {
  rekapId?: string; // composite of uid_YYYY_MM
  uid: string;
  full_name?: string;
  email?: string;
  month: string; // MM
  year: number;
  working_days?: number;
  tepat_waktu?: number;
  terlambat?: number;
  izin?: number;
  sakit?: number;
  tidak_hadir?: number;
  presence_percentage?: number;
  on_time_percentage?: number;
  total_hadir: number;
  total_terlambat: number;
  total_tidak_hadir: number;
  total_hari_kerja: number;
  created_at: string;
  updated_at: string;
}

export interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  isDemoMode: boolean;
}
