/**
 * Utility functions for handling date and time calculations inside Asia/Jakarta timezone.
 */

// Helper to get raw date components in Jakarta timezone
export function getJakartaDateComponents(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  
  const parts = formatter.formatToParts(date);
  const map: { [key: string]: string } = {};
  parts.forEach(p => {
    map[p.type] = p.value;
  });
  
  return {
    year: parseInt(map.year),
    month: parseInt(map.month),
    day: parseInt(map.day),
    hour: parseInt(map.hour),
    minute: parseInt(map.minute),
    second: parseInt(map.second)
  };
}

// Get standard YYYY-MM-DD date string for Jakarta
export function getJakartaDateString(date: Date = new Date()): string {
  const { year, month, day } = getJakartaDateComponents(date);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

// Get HH:mm time string in Jakarta
export function getJakartaTimeString(date: Date = new Date()): string {
  const { hour, minute } = getJakartaDateComponents(date);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// Get Indonesian full format date, e.g. "Jumat, 13 Juni 2025"
export function getIndonesianFullDate(date: Date = new Date()): string {
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  };
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

// Get Month Name in Indonesian
export function getIndonesianMonthName(monthNumber: number): string {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return months[monthNumber - 1] || "";
}

// Convert "HH:mm" to minutes for easy comparison
export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Determine attendance status based on Jakarta check-in time:
 * - Sebelum atau tepat 07:30 -> Tepat Waktu (tepat_waktu)
 * - Antara 07:31 dan 09:00 -> Terlambat (terlambat)
 * - Setelah 09:00 -> Tidak Hadir (tidak_hadir)
 */
export function determineAttendanceStatus(checkInTimeStr: string): 'tepat_waktu' | 'terlambat' | 'tidak_hadir' {
  const checkInMinutes = timeStringToMinutes(checkInTimeStr);
  const onTimeLimitMinutes = timeStringToMinutes("07:30");
  const lateLimitMinutes = timeStringToMinutes("09:00");
  
  if (checkInMinutes <= onTimeLimitMinutes) {
    return 'tepat_waktu';
  } else if (checkInMinutes <= lateLimitMinutes) {
    return 'terlambat';
  } else {
    return 'tidak_hadir';
  }
}
