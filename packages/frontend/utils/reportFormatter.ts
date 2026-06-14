export const reportFormatter = {
  formatStatus(status: string | undefined | null): string {
    if (!status) return "-";
    const statusMap: Record<string, string> = {
      tepat_waktu: "Tepat Waktu",
      terlambat: "Terlambat",
      alpha: "Alpha",
      tidak_hadir: "Alpha",
      izin: "Izin",
      sakit: "Sakit",
      belum_absen: "Belum Absen",
      libur: "Libur",
      piket_libur: "Piket Hari Libur",
      cuti_disetujui: "Cuti Disetujui",
      tugas_sekolah: "Tugas Sekolah",
      pelatihan: "Pelatihan",
      rapat_gabungan: "Rapat Gabungan",
      checkout_pending: "Check-out Perlu Verifikasi",
      needs_verification: "Perlu Verifikasi"
    };
    return statusMap[status.toLowerCase()] || status;
  },

  formatDivision(division: string | undefined | null): string {
    if (!division) return "-";
    const divMap: Record<string, string> = {
      tk: "TK",
      sd: "SD",
      smp: "SMP",
      sma: "SMA",
      all: "Semua Divisi"
    };
    return divMap[division.toLowerCase()] || division.toUpperCase();
  },

  formatFaceVerified(verified: boolean | string | number | undefined | null): string {
    if (verified === undefined || verified === null) return "-";
    if (verified === true || verified === 1 || verified === "Terverifikasi" || verified === "true") {
      return "Terverifikasi";
    }
    return "Tidak";
  },

  formatLocationStatus(status: string | undefined | null): string {
    if (!status) return "-";
    const locMap: Record<string, string> = {
      valid_division_location: "Valid",
      valid_event_location: "Lokasi Kegiatan",
      valid_alkarim_location: "Lokasi Al-Karim",
      needs_admin_verification: "Perlu Verifikasi",
      outside_allowed_location: "Di Luar Area",
      valid: "Valid",
      "lokasi kegiatan": "Lokasi Kegiatan",
      "lokasi al-karim": "Lokasi Al-Karim",
      "perlu verifikasi": "Perlu Verifikasi",
      "di luar area": "Di Luar Area"
    };
    return locMap[status.toLowerCase()] || status;
  },

  formatDate(dateStr: string | undefined | null): string {
    if (!dateStr) return "-";
    try {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        // YYYY-MM-DD to DD/MM/YYYY
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const d = String(date.getDate()).padStart(2, "0");
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const y = date.getFullYear();
      return `${d}/${m}/${y}`;
    } catch (e) {
      return dateStr;
    }
  },

  formatTime(timeStr: string | undefined | null): string {
    if (!timeStr || timeStr === "-") return "-";
    return `${timeStr} WIB`;
  },

  getIndonesianMonthName(monthNum: number | string): string {
    const months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const idx = typeof monthNum === "string" ? parseInt(monthNum) - 1 : monthNum - 1;
    return months[idx] || String(monthNum);
  }
};
