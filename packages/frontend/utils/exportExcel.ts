import * as XLSX from "xlsx";
import { reportFormatter } from "./reportFormatter";

// Helper to calculate auto-fit column widths
function fitColumns(data: any[][], startRow: number = 0) {
  if (data.length === 0) return [];
  const numCols = data[startRow] ? data[startRow].length : data[0].length;
  const cols = [];
  for (let colIdx = 0; colIdx < numCols; colIdx++) {
    let maxLen = 10; // default minimum width
    for (let rowIdx = startRow; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      if (row && row[colIdx] !== undefined && row[colIdx] !== null) {
        const str = String(row[colIdx]);
        if (str.length > maxLen) {
          maxLen = str.length;
        }
      }
    }
    cols.push({ wch: maxLen + 3 }); // add padding
  }
  return cols;
}

// Helper to convert dimensions to A1:EX range string
function getRangeRef(data: any[][]): string {
  if (data.length === 0) return "A1";
  const numRows = data.length;
  const numCols = data[0].length;
  const colLetter = String.fromCharCode(64 + numCols);
  return `A1:${colLetter}${numRows}`;
}

// Helper to format worksheets with SheetJS properties
function formatWorksheet(ws: XLSX.WorkSheet, data: any[][], isSummary: boolean = false) {
  // 1. Column widths auto-fit
  const cols = fitColumns(data, isSummary ? 9 : 0);
  ws['!cols'] = cols;

  // 2. Set auto-filter (only if not summary sheet, and we have headers)
  if (!isSummary && data.length > 1) {
    ws['!autofilter'] = { ref: getRangeRef(data) };
  }

  // 3. Freeze the top row (only if not summary sheet)
  if (!isSummary && data.length > 1) {
    ws['!views'] = [
      { state: 'frozen', ySplit: 1 }
    ];
  }
}

export function exportExcel(reportData: any, filename: string): void {
  const wb = XLSX.utils.book_new();
  const meta = reportData.metadata;
  const isDaily = meta.report_type === "daily";
  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

  const printedAtStr = reportFormatter.formatDate(meta.printed_at.split("T")[0]) + " " + meta.printed_at.split("T")[1].substring(0, 5);

  // ----------------------------------------------------
  // SHEET 1: Ringkasan
  // ----------------------------------------------------
  const ringkasanData: any[][] = [
    ["REKAP ABSENSI GURU SEKOLAH ALAM AL-KARIM"],
    [""],
    ["Tipe Laporan:", isDaily ? "Absensi Harian" : "Rekap Bulanan / Skor Kehadiran"],
    ["Periode:", periodText],
    ["Unit Divisi:", reportFormatter.formatDivision(meta.division)],
    ["Dicetak Pada:", printedAtStr],
    ["Dicetak Oleh:", meta.printed_by || "-"],
    ["Catatan:", isDaily ? "-" : "Presensi dihitung berdasarkan hari kerja efektif."],
    [""],
    [
      "Divisi",
      "Total Guru",
      "Hadir",
      "Tepat Waktu",
      "Terlambat",
      "Alpha",
      "Izin",
      "Sakit",
      "Libur",
      "Piket Hari Libur",
      "Rata-rata Skor"
    ]
  ];

  // Aggregate stats per division from reportData.rows
  const divisions = ["tk", "sd", "smp", "sma"];
  let totalGuruAll = 0;
  let totalHadirAll = 0;
  let totalTepatAll = 0;
  let totalLambatAll = 0;
  let totalAlphaAll = 0;
  let totalIzinAll = 0;
  let totalSakitAll = 0;
  let totalLiburAll = 0;
  let totalPiketAll = 0;
  let totalScoreSumAll = 0;
  let scoreCountAll = 0;

  divisions.forEach(div => {
    const divRows = reportData.rows.filter((r: any) => r.division === div);
    const totalGuru = divRows.length;
    
    let hadir = 0;
    let tepat = 0;
    let lambat = 0;
    let alpha = 0;
    let izin = 0;
    let sakit = 0;
    let libur = 0;
    let piket = 0;
    let scoreSum = 0;
    let scoreCount = 0;

    divRows.forEach((r: any) => {
      // Daily check
      if (isDaily) {
        if (r.status === "tepat_waktu") { tepat++; hadir++; }
        else if (r.status === "terlambat") { lambat++; hadir++; }
        else if (r.status === "tidak_hadir") { alpha++; }
        else if (r.status === "izin") { izin++; }
        else if (r.status === "sakit") { sakit++; }
        else if (r.status === "libur") { libur++; }
        else if (r.status === "piket_libur") { piket++; hadir++; }
      } else {
        // Monthly rollup check
        tepat += r.tepat_waktu || 0;
        lambat += r.terlambat || 0;
        alpha += r.tidak_hadir || 0;
        izin += r.izin || 0;
        sakit += r.sakit || 0;
        libur += r.libur || 0;
        piket += r.piket_libur || 0;
        hadir += (r.tepat_waktu || 0) + (r.terlambat || 0);
        
        if (r.score !== undefined && r.score !== null) {
          scoreSum += r.score;
          scoreCount++;
        }
      }
    });

    const avgScore = scoreCount > 0 ? Math.round(scoreSum / scoreCount) : "-";

    ringkasanData.push([
      reportFormatter.formatDivision(div),
      totalGuru,
      hadir,
      tepat,
      lambat,
      alpha,
      izin,
      sakit,
      libur,
      piket,
      avgScore
    ]);

    // Accumulate total all divisions
    totalGuruAll += totalGuru;
    totalHadirAll += hadir;
    totalTepatAll += tepat;
    totalLambatAll += lambat;
    totalAlphaAll += alpha;
    totalIzinAll += izin;
    totalSakitAll += sakit;
    totalLiburAll += libur;
    totalPiketAll += piket;
    if (typeof avgScore === "number") {
      totalScoreSumAll += scoreSum;
      scoreCountAll += scoreCount;
    }
  });

  const avgScoreAll = scoreCountAll > 0 ? Math.round(totalScoreSumAll / scoreCountAll) : "-";
  ringkasanData.push([
    "Total Semua Divisi",
    totalGuruAll,
    totalHadirAll,
    totalTepatAll,
    totalLambatAll,
    totalAlphaAll,
    totalIzinAll,
    totalSakitAll,
    totalLiburAll,
    totalPiketAll,
    avgScoreAll
  ]);

  const wsRingkasan = XLSX.utils.aoa_to_sheet(ringkasanData);

  // ----------------------------------------------------
  // SHEET 2: Semua Guru
  // ----------------------------------------------------
  const semuaGuruData: any[][] = [];
  if (isDaily) {
    semuaGuruData.push([
      "No",
      "Nama Guru",
      "Divisi",
      "Email",
      "Status Kehadiran",
      "Jam Masuk",
      "Jam Keluar",
      "Verifikasi Wajah",
      "Verifikasi Lokasi",
      "Catatan"
    ]);
  } else {
    semuaGuruData.push([
      "No",
      "Nama Guru",
      "Divisi",
      "Email",
      "Tepat Waktu",
      "Terlambat",
      "Alpha",
      "Izin",
      "Sakit",
      "Libur",
      "Piket Libur",
      "Skor Bulanan",
      "Predikat",
      "Catatan"
    ]);
  }

  // Sort rows: 1. Division 2. Name A-Z
  const sortedRows = [...reportData.rows].sort((a, b) => {
    const divComp = a.division.localeCompare(b.division);
    if (divComp !== 0) return divComp;
    return a.full_name.localeCompare(b.full_name);
  });

  sortedRows.forEach((r: any, idx: number) => {
    if (isDaily) {
      semuaGuruData.push([
        idx + 1,
        r.full_name,
        reportFormatter.formatDivision(r.division),
        r.email,
        reportFormatter.formatStatus(r.status),
        reportFormatter.formatTime(r.check_in_time),
        reportFormatter.formatTime(r.check_out_time),
        reportFormatter.formatFaceVerified(r.face_verified),
        reportFormatter.formatLocationStatus(r.location_status),
        r.notes || "-"
      ]);
    } else {
      semuaGuruData.push([
        idx + 1,
        r.full_name,
        reportFormatter.formatDivision(r.division),
        r.email,
        r.tepat_waktu || 0,
        r.terlambat || 0,
        r.tidak_hadir || 0,
        r.izin || 0,
        r.sakit || 0,
        r.libur || 0,
        r.piket_libur || 0,
        r.score || 0,
        r.predicate || "-",
        r.notes || "-"
      ]);
    }
  });

  const wsSemuaGuru = XLSX.utils.aoa_to_sheet(semuaGuruData);

  // ----------------------------------------------------
  // SHEETS 3-6: TK, SD, SMP, SMA
  // ----------------------------------------------------
  const divSheets: Record<string, XLSX.WorkSheet> = {};
  const divSheetDataMap: Record<string, any[][]> = {};

  divisions.forEach(div => {
    const divRows = sortedRows.filter(r => r.division === div);
    const divSheetData: any[][] = [];

    if (divRows.length === 0) {
      divSheetData.push(["Belum ada data guru untuk divisi ini."]);
    } else {
      if (isDaily) {
        divSheetData.push([
          "No",
          "Nama Guru",
          "Email",
          "Status Kehadiran",
          "Jam Masuk",
          "Jam Keluar",
          "Verifikasi Wajah",
          "Verifikasi Lokasi",
          "Catatan"
        ]);
        divRows.forEach((r, idx) => {
          divSheetData.push([
            idx + 1,
            r.full_name,
            r.email,
            reportFormatter.formatStatus(r.status),
            reportFormatter.formatTime(r.check_in_time),
            reportFormatter.formatTime(r.check_out_time),
            reportFormatter.formatFaceVerified(r.face_verified),
            reportFormatter.formatLocationStatus(r.location_status),
            r.notes || "-"
          ]);
        });
      } else {
        divSheetData.push([
          "No",
          "Nama Guru",
          "Email",
          "Tepat Waktu",
          "Terlambat",
          "Alpha",
          "Izin",
          "Sakit",
          "Libur",
          "Piket Libur",
          "Skor Bulanan",
          "Predikat",
          "Catatan"
        ]);
        divRows.forEach((r, idx) => {
          divSheetData.push([
            idx + 1,
            r.full_name,
            r.email,
            r.tepat_waktu || 0,
            r.terlambat || 0,
            r.tidak_hadir || 0,
            r.izin || 0,
            r.sakit || 0,
            r.libur || 0,
            r.piket_libur || 0,
            r.score || 0,
            r.predicate || "-",
            r.notes || "-"
          ]);
        });
      }
    }
    divSheets[div] = XLSX.utils.aoa_to_sheet(divSheetData);
    divSheetDataMap[div] = divSheetData;
  });

  // ----------------------------------------------------
  // SHEET 7: Skor Kehadiran (Leaderboard)
  // ----------------------------------------------------
  const skorKehadiranData: any[][] = [
    [
      "No",
      "Nama Guru",
      "Divisi",
      "Tepat Waktu",
      "Terlambat",
      "Alpha",
      "Izin",
      "Sakit",
      "Check-out Kosong",
      "Skor Bulanan",
      "Predikat"
    ]
  ];

  // Leaderboard ranking sort logic:
  // 1. Score descending
  // 2. Tepat waktu terbanyak descending
  // 3. Terlambat paling sedikit ascending
  // 4. Name A-Z
  const leaderboardRows = [...reportData.rows].sort((a, b) => {
    const scoreDiff = (b.score || 0) - (a.score || 0);
    if (scoreDiff !== 0) return scoreDiff;

    const tepatDiff = (b.tepat_waktu || 0) - (a.tepat_waktu || 0);
    if (tepatDiff !== 0) return tepatDiff;

    const lambatDiff = (a.terlambat || 0) - (b.terlambat || 0);
    if (lambatDiff !== 0) return lambatDiff;

    return a.full_name.localeCompare(b.full_name);
  });

  leaderboardRows.forEach((r: any, idx: number) => {
    skorKehadiranData.push([
      idx + 1,
      r.full_name,
      reportFormatter.formatDivision(r.division),
      r.tepat_waktu || 0,
      r.terlambat || 0,
      r.tidak_hadir || 0,
      r.izin || 0,
      r.sakit || 0,
      r.check_out_missing || 0,
      r.score || 0,
      r.predicate || "-"
    ]);
  });

  const wsSkorKehadiran = XLSX.utils.aoa_to_sheet(skorKehadiranData);

  // ----------------------------------------------------
  // SHEET 8: Hari Libur & Status Khusus
  // ----------------------------------------------------
  const liburStatusData: any[][] = [
    [
      "No",
      "Tanggal",
      "Jenis",
      "Judul",
      "Berlaku Untuk",
      "Status Hari / Pengaruh Skor",
      "Catatan"
    ]
  ];

  let liburIdx = 1;

  // 1. Add Holiday Calendar dates (Includes merged Sundays)
  if (reportData.calendar_holidays && reportData.calendar_holidays.length > 0) {
    reportData.calendar_holidays.forEach((h: any) => {
      liburStatusData.push([
        liburIdx++,
        reportFormatter.formatDate(h.date),
        h.type || "Hari Libur Sekolah",
        h.title,
        reportFormatter.formatDivision(h.applies_to),
        h.is_workday === 1 ? "Hari Kerja Khusus" : "Hari Libur Efektif",
        h.notes || "-"
      ]);
    });
  }

  // 2. Add Official Events
  if (reportData.official_events && reportData.official_events.length > 0) {
    reportData.official_events.forEach((e: any) => {
      liburStatusData.push([
        liburIdx++,
        `${reportFormatter.formatDate(e.date_start)} s/d ${reportFormatter.formatDate(e.date_end)}`,
        "Kegiatan Resmi Sekolah",
        e.title,
        reportFormatter.formatDivision(e.applies_to),
        e.affects_score === 1 ? "Mempengaruhi Skor" : "Bebas Skor",
        `Lokasi: ${e.location_name || "-"} (Radius: ${e.radius_meters || 100}m)`
      ]);
    });
  }

  // 3. Add Special Statuses (Cuti / Penugasan)
  if (reportData.special_statuses && reportData.special_statuses.length > 0) {
    reportData.special_statuses.forEach((s: any) => {
      liburStatusData.push([
        liburIdx++,
        `${reportFormatter.formatDate(s.date_start)} s/d ${reportFormatter.formatDate(s.date_end)}`,
        "Status Khusus Guru",
        s.title,
        s.full_name || s.uid,
        reportFormatter.formatStatus(s.status_type),
        s.notes || "-"
      ]);
    });
  }

  if (liburStatusData.length === 1) {
    liburStatusData.push(["Tidak ada agenda hari libur atau status khusus pada periode ini.", "", "", "", "", "", ""]);
  }

  const wsLiburStatus = XLSX.utils.aoa_to_sheet(liburStatusData);

  // Apply formatting to all worksheets
  formatWorksheet(wsRingkasan, ringkasanData, true);
  formatWorksheet(wsSemuaGuru, semuaGuruData, false);
  divisions.forEach(div => {
    formatWorksheet(divSheets[div], divSheetDataMap[div], false);
  });
  formatWorksheet(wsSkorKehadiran, skorKehadiranData, false);
  formatWorksheet(wsLiburStatus, liburStatusData, false);

  // Add all sheets to the workbook
  XLSX.utils.book_append_sheet(wb, wsRingkasan, "Ringkasan");
  XLSX.utils.book_append_sheet(wb, wsSemuaGuru, "Semua Guru");
  XLSX.utils.book_append_sheet(wb, divSheets.tk, "TK");
  XLSX.utils.book_append_sheet(wb, divSheets.sd, "SD");
  XLSX.utils.book_append_sheet(wb, divSheets.smp, "SMP");
  XLSX.utils.book_append_sheet(wb, divSheets.sma, "SMA");
  XLSX.utils.book_append_sheet(wb, wsSkorKehadiran, "Skor Kehadiran");
  XLSX.utils.book_append_sheet(wb, wsLiburStatus, "Hari Libur & Status Khusus");

  // Save the workbook
  XLSX.writeFile(wb, `${filename}.xlsx`);
}
