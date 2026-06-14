import { reportFormatter } from "./reportFormatter";

export function exportCsv(reportData: any, filename: string): void {
  const meta = reportData.metadata;
  const isDaily = meta.report_type === "daily";
  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

  // Headers
  const headers = [
    "No",
    "Nama Guru",
    "Divisi",
    "Tanggal/Periode",
    "Status Kehadiran",
    "Jam Masuk",
    "Jam Keluar",
    "Verifikasi Wajah",
    "Verifikasi Lokasi",
    "Catatan"
  ];

  // Rows mapping
  const csvRows = [headers.join(",")];

  reportData.rows.forEach((r: any, idx: number) => {
    let statusText = "-";
    let inTime = "-";
    let outTime = "-";
    let face = "-";
    let loc = "-";
    let notes = r.notes || "-";

    if (isDaily) {
      statusText = reportFormatter.formatStatus(r.status);
      inTime = reportFormatter.formatTime(r.check_in_time);
      outTime = reportFormatter.formatTime(r.check_out_time);
      face = reportFormatter.formatFaceVerified(r.face_verified);
      loc = reportFormatter.formatLocationStatus(r.location_status);
    } else {
      statusText = `Skor: ${r.score} (${r.predicate})`;
      inTime = `Tepat: ${r.tepat_waktu}`;
      outTime = `Lambat: ${r.terlambat}`;
      face = `Alpha: ${r.tidak_hadir}`;
      loc = `Izin: ${r.izin}, Sakit: ${r.sakit}, Piket: ${r.piket_libur}`;
    }

    // Escape commas inside quotes
    const rowValues = [
      idx + 1,
      `"${r.full_name.replace(/"/g, '""')}"`,
      `"${reportFormatter.formatDivision(r.division)}"`,
      `"${periodText}"`,
      `"${statusText}"`,
      `"${inTime}"`,
      `"${outTime}"`,
      `"${face}"`,
      `"${loc}"`,
      `"${notes.replace(/"/g, '""')}"`
    ];

    csvRows.push(rowValues.join(","));
  });

  const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Helper for exporting multiple division-specific CSVs
export function exportCsvPerDivision(reportData: any, baseFilename: string): void {
  const divisions = ["tk", "sd", "smp", "sma"];
  
  divisions.forEach(div => {
    const divRows = reportData.rows.filter((r: any) => r.division === div);
    if (divRows.length === 0) return; // skip empty

    const divReportData = {
      ...reportData,
      rows: divRows
    };

    exportCsv(divReportData, `${baseFilename}-${div.toUpperCase()}`);
  });
}
