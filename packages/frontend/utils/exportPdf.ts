import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { reportFormatter } from "./reportFormatter";

// Helper to load image as Base64 in browser
function loadImage(url: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        resolve("");
      }
    };
    img.onerror = () => {
      resolve("");
    };
  });
}

export async function generatePdf(reportData: any, signerName: string, signerTitle: string): Promise<jsPDF> {
  const meta = reportData.metadata;
  const summary = reportData.summary;
  const isDaily = meta.report_type === "daily";
  const isMonthly = meta.report_type === "monthly";
  const isScore = meta.report_type === "score";

  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

  const printedAtStr = reportFormatter.formatDate(meta.printed_at.split("T")[0]) + " " + meta.printed_at.split("T")[1].substring(0, 5);

  // Determine page orientation
  // Monthly and Score reports must use A4 landscape
  // Daily report: Portrait
  const orientation = (isMonthly || isScore) ? "l" : "p";
  
  const doc = new jsPDF(orientation, "pt", "a4");
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  
  const margin = { top: 40, bottom: 45, left: 40, right: 40 };
  let currentY = margin.top;

  // Load School Logo
  const logoBase64 = await loadImage("/assets/logo-saa.png");

  // 1. Official Kop Surat (Only on Page 1)
  if (logoBase64) {
    doc.addImage(logoBase64, "PNG", margin.left, currentY, 55, 55);
  }
  
  const textLeftOffset = logoBase64 ? margin.left + 70 : margin.left;
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(11, 42, 91); // navy #0B2A5B
  doc.text("SMA AL-KARIM BANDAR LAMPUNG", textLeftOffset, currentY + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // slate #475569
  doc.text("Jln. Raya Pinang Jaya, Kel. Pinang Jaya, Kec. Kemiling, Bandar Lampung", textLeftOffset, currentY + 24);
  doc.text("NPSN: 70053634 | Email: Smaalkarimlampung@gmail.com", textLeftOffset, currentY + 34);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(212, 175, 55); // gold #D4AF37
  doc.text("AL-KARIM LAMPUNG", textLeftOffset, currentY + 45);

  doc.setFont("helvetica", "oblique");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text("“The Best Education For The Best Generation”", textLeftOffset, currentY + 54);

  currentY += 62;

  // Navy/Gold separator line
  doc.setDrawColor(11, 42, 91);
  doc.setLineWidth(3);
  doc.line(margin.left, currentY, pageWidth - margin.right, currentY);

  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(1.5);
  doc.line(margin.left, currentY + 4, pageWidth - margin.right, currentY + 4);

  currentY += 15;

  // 2. Document Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(11, 42, 91);

  let docTitle = "LAPORAN ABSENSI GURU";
  if (isDaily) docTitle = "LAPORAN ABSENSI GURU HARIAN";
  else if (isMonthly) docTitle = "REKAP ABSENSI GURU BULANAN";
  else if (isScore) docTitle = "LAPORAN SKOR KEHADIRAN GURU";

  const titleWidth = doc.getTextWidth(docTitle);
  const titleX = (pageWidth - titleWidth) / 2;
  doc.text(docTitle, titleX, currentY);

  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(1.5);
  doc.line(titleX, currentY + 4, titleX + titleWidth, currentY + 4);

  currentY += 18;

  // 3. Metadata Panel
  const metaX = margin.left;
  const metaWidth = pageWidth - margin.left - margin.right;
  const metaHeight = isMonthly ? 54 : 32;

  doc.setFillColor(248, 249, 250); // bg-slate-50
  doc.setDrawColor(241, 245, 249); // border-slate-100
  doc.setLineWidth(1);
  doc.roundedRect(metaX, currentY, metaWidth, metaHeight, 4, 4, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139); // slate-400

  const leftColX = metaX + 15;
  const rightColX = metaX + (metaWidth / 2) + 15;
  let itemY = currentY + 12;

  // Left column items
  doc.text("Periode Laporan:", leftColX, itemY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text(periodText, leftColX + 85, itemY);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text("Unit/Divisi:", leftColX, itemY + 10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text(reportFormatter.formatDivision(meta.division), leftColX + 85, itemY + 10);

  if (isDaily) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Status Hari:", leftColX, itemY + 20);
    doc.setFont("helvetica", "bold");
    const isHoliday = meta.is_holiday;
    doc.setTextColor(isHoliday ? 217 : 22, isHoliday ? 119 : 163, isHoliday ? 6 : 74); // amber or green
    doc.text(isHoliday ? `Libur (${meta.holiday_title})` : "Hari Kerja Efektif", leftColX + 85, itemY + 20);
  } else if (isMonthly) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Total Hari Kerja Efektif:", leftColX, itemY + 20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    const workDaysVal = meta.effective_workdays !== undefined ? meta.effective_workdays : meta.total_work_days;
    const workDaysStr = typeof workDaysVal === "number" ? `${workDaysVal} hari` : (workDaysVal || "-");
    doc.text(workDaysStr, leftColX + 105, itemY + 20);
    
    doc.setFont("helvetica", "oblique");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text("* Presensi dihitung berdasarkan hari kerja efektif.", leftColX, itemY + 32);
  }

  // Right column items
  let rightItemY = currentY + 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5); // restore font size
  doc.setTextColor(100, 116, 139);
  doc.text("Dicetak Pada:", rightColX, rightItemY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text(printedAtStr, rightColX + 70, rightItemY);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text("Dicetak Oleh:", rightColX, rightItemY + 10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text(meta.printed_by || "-", rightColX + 70, rightItemY + 10);

  if (isMonthly) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Total Hari Libur:", rightColX, rightItemY + 20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    const liburVal = meta.holiday_count !== undefined ? meta.holiday_count : meta.total_libur;
    const liburStr = typeof liburVal === "number" ? `${liburVal} hari` : (liburVal || "-");
    doc.text(liburStr, rightColX + 70, rightItemY + 20);
  } else if (isScore) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Total Guru Aktif:", rightColX, rightItemY + 20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(summary.total_guru !== undefined && summary.total_guru !== null ? `${summary.total_guru} guru` : "-", rightColX + 70, rightItemY + 20);
  }

  currentY += metaHeight + 12;

  // 4. Summaries Metrics Cards
  const totalGaps = 4;
  const gapSize = 8;
  const colWidth = (pageWidth - margin.left - margin.right - (totalGaps * gapSize)) / 5;
  const metricHeight = 32;

  const drawMetric = (x: number, y: number, title: string, value: string, textCol: [number, number, number], bgCol: [number, number, number], borderCol: [number, number, number]) => {
    doc.setFillColor(...bgCol);
    doc.setDrawColor(...borderCol);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, colWidth, metricHeight, 4, 4, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(title.toUpperCase(), x + 6, y + 9);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...textCol);
    doc.text(value, x + 6, y + 23);
  };

  let xCoord = margin.left;
  if (isDaily) {
    drawMetric(xCoord, currentY, "Total Guru", String(summary.total_guru), [11, 42, 91], [255, 255, 255], [241, 245, 249]);
    drawMetric(xCoord + colWidth + gapSize, currentY, "Hadir", String(summary.total_hadir), [67, 160, 71], [240, 253, 244], [220, 252, 231]);
    drawMetric(xCoord + 2 * (colWidth + gapSize), currentY, "Terlambat", String(summary.total_terlambat), [249, 168, 37], [254, 249, 195], [254, 240, 138]);
    drawMetric(xCoord + 3 * (colWidth + gapSize), currentY, "Alpha", String(summary.total_tidak_hadir), [229, 57, 53], [254, 242, 242], [254, 226, 226]);
    drawMetric(xCoord + 4 * (colWidth + gapSize), currentY, "Izin / Sakit", String((summary.total_izin || 0) + (summary.total_sakit || 0)), [30, 136, 229], [239, 246, 255], [219, 234, 254]);
  } else if (isMonthly) {
    drawMetric(xCoord, currentY, "Total Guru", String(summary.total_guru), [11, 42, 91], [255, 255, 255], [241, 245, 249]);
    drawMetric(xCoord + colWidth + gapSize, currentY, "Tepat Waktu", String(summary.total_tepat_waktu), [67, 160, 71], [240, 253, 244], [220, 252, 231]);
    drawMetric(xCoord + 2 * (colWidth + gapSize), currentY, "Terlambat", String(summary.total_terlambat), [249, 168, 37], [254, 249, 195], [254, 240, 138]);
    drawMetric(xCoord + 3 * (colWidth + gapSize), currentY, "Alpha", String(summary.total_tidak_hadir), [229, 57, 53], [254, 242, 242], [254, 226, 226]);
    
    const avgPresenceStr = (summary.avg_presence !== undefined && summary.avg_presence !== null && summary.avg_presence !== "-")
      ? `${summary.avg_presence}%`
      : "-";
    drawMetric(xCoord + 4 * (colWidth + gapSize), currentY, "Presensi Rerata", avgPresenceStr, [30, 136, 229], [239, 246, 255], [219, 234, 254]);
  } else if (isScore) {
    drawMetric(xCoord, currentY, "Skor Rerata", String(summary.avg_score), [11, 42, 91], [255, 255, 255], [241, 245, 249]);
    drawMetric(xCoord + colWidth + gapSize, currentY, "Tertinggi", String(summary.highest_score), [67, 160, 71], [240, 253, 244], [220, 252, 231]);
    drawMetric(xCoord + 2 * (colWidth + gapSize), currentY, "Terendah", String(summary.lowest_score), [229, 57, 53], [254, 242, 242], [254, 226, 226]);
    drawMetric(xCoord + 3 * (colWidth + gapSize), currentY, "Sangat Baik", `${summary.sangat_baik_count} Guru`, [30, 136, 229], [239, 246, 255], [219, 234, 254]);
    drawMetric(xCoord + 4 * (colWidth + gapSize), currentY, "Pembinaan", `${summary.perlu_pembinaan_count} Guru`, [249, 168, 37], [254, 249, 195], [254, 240, 138]);
  }

  currentY += metricHeight + 15;

  // 4.5. Holiday Section (Monthly report only)
  if (isMonthly) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(11, 42, 91);
    doc.text("Daftar Hari Libur / Tidak Dihitung Skor", margin.left, currentY);
    currentY += 8;

    const holidays = reportData.calendar_holidays || [];
    if (holidays.length === 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("Tidak ada hari libur pada periode ini.", margin.left, currentY);
      currentY += 15;
    } else {
      const holidayHeaders = ["No", "Tanggal", "Keterangan", "Berlaku Untuk"];
      const holidayRows = holidays.map((h: any, idx: number) => [
        idx + 1,
        reportFormatter.formatDate(h.date),
        h.title,
        reportFormatter.formatDivision(h.applies_to)
      ]);
      
      autoTable(doc, {
        startY: currentY,
        head: [holidayHeaders],
        body: holidayRows,
        theme: "striped",
        headStyles: {
          fillColor: [71, 85, 105], // Slate Gray
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: "bold",
          halign: "center"
        },
        bodyStyles: {
          fontSize: 7,
          textColor: [71, 85, 105]
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 25 },
          1: { halign: "center", cellWidth: 100 },
          2: { halign: "left" },
          3: { halign: "center", cellWidth: 100 }
        },
        margin: { left: margin.left, right: margin.right },
        rowPageBreak: "avoid"
      });
      
      currentY = (doc as any).lastAutoTable.finalY + 15;
    }
  }

  // 5. Build Columns & Rows
  let headers: string[] = [];
  let tableData: any[][] = [];
  let columnStyles: any = {};

  if (isDaily) {
    headers = ["No", "Nama Guru", "Divisi", "Status", "Masuk", "Keluar", "Wajah", "Lokasi", "Catatan"];
    tableData = reportData.rows.map((r: any, idx: number) => [
      idx + 1,
      r.full_name,
      reportFormatter.formatDivision(r.division),
      reportFormatter.formatStatus(r.status),
      reportFormatter.formatTime(r.check_in_time),
      reportFormatter.formatTime(r.check_out_time),
      reportFormatter.formatFaceVerified(r.face_verified),
      reportFormatter.formatLocationStatus(r.location_status),
      r.notes || "-"
    ]);
    columnStyles = {
      0: { halign: "center", cellWidth: 25 },
      1: { halign: "left", fontStyle: "bold", textColor: [11, 42, 91] },
      2: { halign: "center", cellWidth: 40 },
      3: { halign: "center", cellWidth: 60 },
      4: { halign: "center", cellWidth: 50 },
      5: { halign: "center", cellWidth: 50 },
      6: { halign: "center", cellWidth: 55 },
      7: { halign: "center", cellWidth: 60 },
      8: { halign: "left" }
    };
  } else if (isMonthly) {
    headers = ["No", "Nama Guru", "Divisi", "Tepat", "Telat", "Alpha", "Izin", "Sakit", "Libur", "Piket", "Skor", "Predikat"];
    tableData = reportData.rows.map((r: any, idx: number) => [
      idx + 1,
      r.full_name,
      reportFormatter.formatDivision(r.division),
      r.tepat_waktu || 0,
      r.terlambat || 0,
      r.tidak_hadir || 0,
      r.izin || 0,
      r.sakit || 0,
      r.libur || 0,
      r.piket_libur || 0,
      r.score || 0,
      r.predicate || "-"
    ]);
    columnStyles = {
      0: { halign: "center", cellWidth: 25 },
      1: { halign: "left", fontStyle: "bold", textColor: [11, 42, 91] },
      2: { halign: "center", cellWidth: 40 },
      3: { halign: "center", cellWidth: 42 },
      4: { halign: "center", cellWidth: 42 },
      5: { halign: "center", cellWidth: 42 },
      6: { halign: "center", cellWidth: 38 },
      7: { halign: "center", cellWidth: 38 },
      8: { halign: "center", cellWidth: 38 },
      9: { halign: "center", cellWidth: 38 },
      10: { halign: "center", fontStyle: "bold", cellWidth: 40 },
      11: { halign: "center", fontStyle: "bold", cellWidth: 80 }
    };
  } else if (isScore) {
    headers = ["No", "Nama Guru", "Divisi", "Tepat", "Telat", "Alpha", "Izin", "Sakit", "No Out", "Skor", "Predikat"];
    tableData = reportData.rows.map((r: any, idx: number) => [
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
    columnStyles = {
      0: { halign: "center", cellWidth: 30 },
      1: { halign: "left", fontStyle: "bold", textColor: [11, 42, 91] },
      2: { halign: "center", cellWidth: 45 },
      3: { halign: "center", cellWidth: 45 },
      4: { halign: "center", cellWidth: 45 },
      5: { halign: "center", cellWidth: 45 },
      6: { halign: "center", cellWidth: 40 },
      7: { halign: "center", cellWidth: 40 },
      8: { halign: "center", cellWidth: 60 },
      9: { halign: "center", fontStyle: "bold", cellWidth: 45 },
      10: { halign: "center", fontStyle: "bold", cellWidth: 90 }
    };
  }

  // 6. Draw Table with AutoTable pagination
  autoTable(doc, {
    startY: currentY,
    head: [headers],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [11, 42, 91], // Navy #0B2A5B
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: "bold",
      halign: "center",
      valign: "middle"
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [71, 85, 105],
      valign: "middle"
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252] // light gray background slate-50
    },
    columnStyles: columnStyles,
    margin: { top: 55, bottom: 45, left: margin.left, right: margin.right },
    rowPageBreak: "avoid",
    didDrawPage: (data) => {
      // Continued Page Header (Page 2+)
      if (data.pageNumber > 1) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(11, 42, 91);
        
        let headerText = "Laporan Absensi Guru — Lanjutan";
        if (isDaily) headerText = "Laporan Absensi Harian Guru — Lanjutan";
        else if (isMonthly) headerText = "Rekap Absensi Guru Bulanan — Lanjutan";
        else if (isScore) headerText = "Laporan Skor Kehadiran Guru — Lanjutan";
        
        doc.text(headerText, margin.left, 28);
        
        // Gold line under continued header
        doc.setDrawColor(212, 175, 55);
        doc.setLineWidth(1);
        doc.line(margin.left, 33, pageWidth - margin.right, 33);
      }
    }
  });

  // 7. Signature Placement logic
  const finalY = (doc as any).lastAutoTable.finalY || currentY;
  const signatureHeight = 120; // ~42mm
  const bottomMarginLimit = margin.bottom + 10;
  
  let signatureY = 0;
  if (finalY + signatureHeight <= pageHeight - bottomMarginLimit) {
    signatureY = finalY + 15;
  } else {
    doc.addPage();
    // Draw continued page header for signature page
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(11, 42, 91);
    
    let headerText = "Laporan Absensi Guru — Tanda Tangan";
    if (isDaily) headerText = "Laporan Absensi Harian Guru — Tanda Tangan";
    else if (isMonthly) headerText = "Rekap Absensi Guru Bulanan — Tanda Tangan";
    else if (isScore) headerText = "Laporan Skor Kehadiran Guru — Tanda Tangan";
    
    doc.text(headerText, margin.left, 28);
    
    // Gold line under continued header
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(1);
    doc.line(margin.left, 33, pageWidth - margin.right, 33);
    
    signatureY = 55;
  }

  // Draw Signature Elements
  const signBlockWidth = 180;
  const signX = pageWidth - margin.right - signBlockWidth;
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);

  const today = new Date();
  const indonesianMonths = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const dateText = `Bandar Lampung, ${today.getDate()} ${indonesianMonths[today.getMonth()]} ${today.getFullYear()}`;
  doc.text(dateText, signX, signatureY);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(11, 42, 91);
  doc.text(signerTitle, signX, signatureY + 14);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("SMA Al-Karim Bandar Lampung", signX, signatureY + 26);

  // Line for signature
  doc.setDrawColor(148, 163, 184); // slate-300
  doc.setLineWidth(0.5);
  doc.line(signX, signatureY + 72, signX + signBlockWidth - 10, signatureY + 72);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(11, 42, 91);
  doc.text(signerName, signX, signatureY + 84);

  // 8. Footer Page Numbers on every page (Halaman X dari Y)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    
    const footerText = `Halaman ${i} dari ${totalPages}`;
    const textWidth = doc.getTextWidth(footerText);
    
    // Bottom center footer
    doc.text(footerText, (pageWidth - textWidth) / 2, pageHeight - 20);
  }

  return doc;
}

export async function exportPdf(reportData: any, signerName: string, signerTitle: string, filename: string): Promise<void> {
  const doc = await generatePdf(reportData, signerName, signerTitle);
  doc.save(`${filename}.pdf`);
}
