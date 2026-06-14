export interface SchoolConfig {
  name: string;
  appName: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  checkInOnTimeLimit: string;
  checkInLateLimit: string;
  timezone: string;
}

export const SCHOOL_CONFIG: SchoolConfig = {
  name: "Sekolah Alam Al-Karim",
  appName: "Absen Guru",
  latitude: -6.202184960774603,
  longitude: 106.79411528591861,
  radiusMeters: 300,
  checkInOnTimeLimit: "07:30",
  checkInLateLimit: "08:15",
  timezone: "Asia/Jakarta"
};
