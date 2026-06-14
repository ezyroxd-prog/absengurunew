import React, { useState } from "react";
import { Table, Calendar, Star, Info } from "lucide-react";
import { reportFormatter } from "../../../utils/reportFormatter";

interface ExcelReportPreviewProps {
  reportData: any;
}

export default function ExcelReportPreview({ reportData }: ExcelReportPreviewProps) {
  const [activeTab, setActiveTab] = useState<string>("Ringkasan");
  const meta = reportData.metadata;
  const isDaily = meta.report_type === "daily";
  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

  const printedAtStr = reportFormatter.formatDate(meta.printed_at.split("T")[0]) + " " + meta.printed_at.split("T")[1].substring(0, 5);

  const tabs = [
    { name: "Ringkasan", icon: Info },
    { name: "Semua Guru", icon: Table },
    { name: "TK", icon: Table },
    { name: "SD", icon: Table },
    { name: "SMP", icon: Table },
    { name: "SMA", icon: Table },
    { name: "Skor Kehadiran", icon: Star },
    { name: "Hari Libur & Status Khusus", icon: Calendar }
  ];

  // Compile summary details per division
  const divisions = ["tk", "sd", "smp", "sma"];
  const divisionSummaries = divisions.map(div => {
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
      if (isDaily) {
        if (r.status === "tepat_waktu") { tepat++; hadir++; }
        else if (r.status === "terlambat") { lambat++; hadir++; }
        else if (r.status === "tidak_hadir") { alpha++; }
        else if (r.status === "izin") { izin++; }
        else if (r.status === "sakit") { sakit++; }
        else if (r.status === "libur") { libur++; }
        else if (r.status === "piket_libur") { piket++; hadir++; }
      } else {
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

    return {
      name: reportFormatter.formatDivision(div),
      totalGuru,
      hadir,
      tepat,
      lambat,
      alpha,
      izin,
      sakit,
      libur,
      piket,
      avgScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : "-"
    };
  });

  const totals = divisionSummaries.reduce(
    (acc, curr) => {
      acc.totalGuru += curr.totalGuru;
      acc.hadir += curr.hadir;
      acc.tepat += curr.tepat;
      acc.lambat += curr.lambat;
      acc.alpha += curr.alpha;
      acc.izin += curr.izin;
      acc.sakit += curr.sakit;
      acc.libur += curr.libur;
      acc.piket += curr.piket;
      return acc;
    },
    { totalGuru: 0, hadir: 0, tepat: 0, lambat: 0, alpha: 0, izin: 0, sakit: 0, libur: 0, piket: 0 }
  );

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "tepat_waktu":
      case "tepat waktu":
      case "valid":
      case "terverifikasi":
        return "text-green-600 bg-green-50";
      case "terlambat":
      case "lokasi kegiatan":
        return "text-yellow-600 bg-yellow-50";
      case "tidak_hadir":
      case "tidak hadir":
      case "alpha":
      case "di luar area":
        return "text-red-600 bg-red-50";
      case "izin":
      case "cuti disetujui":
      case "cuti_disetujui":
        return "text-blue-600 bg-blue-50";
      case "sakit":
      case "perlu verifikasi":
        return "text-orange-600 bg-orange-50";
      case "libur":
        return "text-slate-650 bg-slate-50";
      case "piket_libur":
      case "piket hari libur":
        return "text-purple-600 bg-purple-50";
      default:
        return "text-slate-600";
    }
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-blue-800 flex items-start gap-2">
        <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
        <p className="font-semibold text-[11px]">
          Preview ini menampilkan susunan sheet Excel. File asli akan diunduh dalam format .xlsx dengan format warna dan kolasi kolom yang lengkap.
        </p>
      </div>

      {/* Tabs bar simulating Excel sheets */}
      <div className="flex border-b border-slate-200 overflow-x-auto bg-slate-50/50 p-1.5 rounded-xl gap-1">
        {tabs.map((tab) => {
          const TabIcon = tab.icon;
          const isActive = activeTab === tab.name;
          return (
            <button
              key={tab.name}
              type="button"
              onClick={() => setActiveTab(tab.name)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-white text-primary-navy shadow-sm border border-slate-200/50"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-100/50"
              }`}
            >
              <TabIcon className={`w-3.5 h-3.5 ${isActive ? "text-gold-accent" : "text-slate-400"}`} />
              <span>{tab.name}</span>
            </button>
          );
        })}
      </div>

      {/* Excel Sheet Content Area */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-inner min-h-[300px] max-h-[50vh] overflow-y-auto">
        
        {/* SHEET: Ringkasan */}
        {activeTab === "Ringkasan" && (
          <div className="p-6 space-y-6">
            <div className="space-y-1">
              <h2 className="text-sm font-black text-primary-navy uppercase">REKAP ABSENSI GURU SEKOLAH ALAM AL-KARIM</h2>
              <div className="grid grid-cols-2 gap-4 text-[10px] text-slate-500 font-semibold max-w-md mt-2">
                <div>Periode: <span className="text-slate-750 font-bold">{periodText}</span></div>
                <div>Dicetak Oleh: <span className="text-slate-750 font-bold">{meta.printed_by}</span></div>
                <div>Tipe: <span className="text-slate-750 font-bold">{isDaily ? "Harian" : "Bulanan"}</span></div>
                <div>Dicetak Pada: <span className="text-slate-750 font-bold">{printedAtStr}</span></div>
              </div>
            </div>

            <table className="w-full border-collapse text-left border border-slate-150">
              <thead>
                <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider text-[9px] border-b border-slate-200">
                  <th className="p-3 border-r border-slate-200">Divisi</th>
                  <th className="p-3 text-center border-r border-slate-200">Total Guru</th>
                  <th className="p-3 text-center border-r border-slate-200">Hadir</th>
                  <th className="p-3 text-center border-r border-slate-200">Tepat</th>
                  <th className="p-3 text-center border-r border-slate-200">Lambat</th>
                  <th className="p-3 text-center border-r border-slate-200">Alpha</th>
                  <th className="p-3 text-center border-r border-slate-200">Izin</th>
                  <th className="p-3 text-center border-r border-slate-200">Sakit</th>
                  <th className="p-3 text-center border-r border-slate-200">Libur</th>
                  <th className="p-3 text-center border-r border-slate-200">Piket</th>
                  <th className="p-3 text-center">Rata-rata Skor</th>
                </tr>
              </thead>
              <tbody className="text-[10px] text-slate-750 divide-y divide-slate-250">
                {divisionSummaries.map((s, i) => (
                  <tr key={i} className="hover:bg-slate-50/30">
                    <td className="p-3 font-bold border-r border-slate-200 bg-slate-50/20">{s.name}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono">{s.totalGuru}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono text-green-700">{s.hadir}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono">{s.tepat}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono text-yellow-700">{s.lambat}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono text-red-600">{s.alpha}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono">{s.izin}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono">{s.sakit}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono">{s.libur}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-mono text-purple-700">{s.piket}</td>
                    <td className="p-3 text-center font-black text-primary-navy">{s.avgScore}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50/50 font-black border-t-2 border-slate-300">
                  <td className="p-3 border-r border-slate-200">Total Semua Divisi</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono">{totals.totalGuru}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono text-green-700">{totals.hadir}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono">{totals.tepat}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono text-yellow-700">{totals.lambat}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono text-red-600">{totals.alpha}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono">{totals.izin}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono">{totals.sakit}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono">{totals.libur}</td>
                  <td className="p-3 text-center border-r border-slate-200 font-mono text-purple-700">{totals.piket}</td>
                  <td className="p-3 text-center font-black text-primary-navy bg-gold-accent/10">
                    {reportData.summary.avg_score || "-"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* SHEET: Semua Guru */}
        {activeTab === "Semua Guru" && (
          <div className="p-4">
            <table className="w-full border-collapse text-left border border-slate-100">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[9px] uppercase">
                  <th className="p-2 border-r border-slate-200 w-8">No</th>
                  <th className="p-2 border-r border-slate-200">Nama Guru</th>
                  <th className="p-2 border-r border-slate-200">Divisi</th>
                  <th className="p-2 border-r border-slate-200">Email</th>
                  {isDaily ? (
                    <>
                      <th className="p-2 border-r border-slate-200">Status</th>
                      <th className="p-2 border-r border-slate-200">Masuk</th>
                      <th className="p-2 border-r border-slate-200">Keluar</th>
                      <th className="p-2 border-r border-slate-200">Wajah</th>
                      <th className="p-2 border-r border-slate-200">Lokasi</th>
                      <th className="p-2">Catatan</th>
                    </>
                  ) : (
                    <>
                      <th className="p-2 border-r border-slate-200">Tepat</th>
                      <th className="p-2 border-r border-slate-200">Lambat</th>
                      <th className="p-2 border-r border-slate-200">Alpha</th>
                      <th className="p-2 border-r border-slate-200">Izin</th>
                      <th className="p-2 border-r border-slate-200">Sakit</th>
                      <th className="p-2 border-r border-slate-200">Piket</th>
                      <th className="p-2 border-r border-slate-200">Skor</th>
                      <th className="p-2">Predikat</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="text-[10px] text-slate-700 divide-y divide-slate-100 font-medium">
                {reportData.rows.map((r: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="p-2 border-r border-slate-250 text-center font-mono">{idx + 1}</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{r.full_name}</td>
                    <td className="p-2 border-r border-slate-250 font-bold">{reportFormatter.formatDivision(r.division)}</td>
                    <td className="p-2 border-r border-slate-250 font-mono">{r.email}</td>
                    {isDaily ? (
                      <>
                        <td className={`p-2 border-r border-slate-250 font-bold ${getStatusColor(r.status)}`}>
                          {reportFormatter.formatStatus(r.status)}
                        </td>
                        <td className="p-2 border-r border-slate-250 font-mono">{reportFormatter.formatTime(r.check_in_time)}</td>
                        <td className="p-2 border-r border-slate-250 font-mono">{reportFormatter.formatTime(r.check_out_time)}</td>
                        <td className="p-2 border-r border-slate-250 font-bold">{reportFormatter.formatFaceVerified(r.face_verified)}</td>
                        <td className={`p-2 border-r border-slate-250 font-bold ${getStatusColor(r.location_status)}`}>
                          {reportFormatter.formatLocationStatus(r.location_status)}
                        </td>
                        <td className="p-2 truncate max-w-xs">{r.notes || "-"}</td>
                      </>
                    ) : (
                      <>
                        <td className="p-2 border-r border-slate-250 font-mono text-center">{r.tepat_waktu}</td>
                        <td className="p-2 border-r border-slate-250 font-mono text-center">{r.terlambat}</td>
                        <td className="p-2 border-r border-slate-250 font-mono text-center text-red-600 bg-red-50/5">{r.tidak_hadir}</td>
                        <td className="p-2 border-r border-slate-250 font-mono text-center">{r.izin}</td>
                        <td className="p-2 border-r border-slate-250 font-mono text-center">{r.sakit}</td>
                        <td className="p-2 border-r border-slate-250 font-mono text-center text-purple-700">{r.piket_libur}</td>
                        <td className="p-2 border-r border-slate-250 font-mono font-black text-primary-navy text-center bg-slate-50/50">{r.score}</td>
                        <td className={`p-2 font-bold ${getStatusColor(r.predicate)}`}>{r.predicate}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SHEETS: TK, SD, SMP, SMA */}
        {divisions.includes(activeTab.toLowerCase()) && (
          <div className="p-4">
            {reportData.rows.filter((r: any) => r.division === activeTab.toLowerCase()).length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-semibold italic">
                Belum ada data guru untuk divisi {activeTab} ini.
              </div>
            ) : (
              <table className="w-full border-collapse text-left border border-slate-100">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[9px] uppercase">
                    <th className="p-2 border-r border-slate-200 w-8">No</th>
                    <th className="p-2 border-r border-slate-200">Nama Guru</th>
                    <th className="p-2 border-r border-slate-200">Email</th>
                    {isDaily ? (
                      <>
                        <th className="p-2 border-r border-slate-200">Status</th>
                        <th className="p-2 border-r border-slate-200">Masuk</th>
                        <th className="p-2 border-r border-slate-200">Keluar</th>
                        <th className="p-2 border-r border-slate-200">Wajah</th>
                        <th className="p-2 border-r border-slate-200">Lokasi</th>
                        <th className="p-2">Catatan</th>
                      </>
                    ) : (
                      <>
                        <th className="p-2 border-r border-slate-200">Tepat</th>
                        <th className="p-2 border-r border-slate-200">Lambat</th>
                        <th className="p-2 border-r border-slate-200">Alpha</th>
                        <th className="p-2 border-r border-slate-200">Izin</th>
                        <th className="p-2 border-r border-slate-200">Sakit</th>
                        <th className="p-2 border-r border-slate-200">Piket</th>
                        <th className="p-2 border-r border-slate-200">Skor</th>
                        <th className="p-2">Predikat</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="text-[10px] text-slate-700 divide-y divide-slate-100 font-medium">
                  {reportData.rows
                    .filter((r: any) => r.division === activeTab.toLowerCase())
                    .map((r: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-2 border-r border-slate-250 text-center font-mono">{idx + 1}</td>
                        <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{r.full_name}</td>
                        <td className="p-2 border-r border-slate-250 font-mono">{r.email}</td>
                        {isDaily ? (
                          <>
                            <td className={`p-2 border-r border-slate-250 font-bold ${getStatusColor(r.status)}`}>
                              {reportFormatter.formatStatus(r.status)}
                            </td>
                            <td className="p-2 border-r border-slate-250 font-mono">{reportFormatter.formatTime(r.check_in_time)}</td>
                            <td className="p-2 border-r border-slate-250 font-mono">{reportFormatter.formatTime(r.check_out_time)}</td>
                            <td className="p-2 border-r border-slate-250 font-bold">{reportFormatter.formatFaceVerified(r.face_verified)}</td>
                            <td className={`p-2 border-r border-slate-250 font-bold ${getStatusColor(r.location_status)}`}>
                              {reportFormatter.formatLocationStatus(r.location_status)}
                            </td>
                            <td className="p-2 truncate max-w-xs">{r.notes || "-"}</td>
                          </>
                        ) : (
                          <>
                            <td className="p-2 border-r border-slate-250 font-mono text-center">{r.tepat_waktu}</td>
                            <td className="p-2 border-r border-slate-250 font-mono text-center">{r.terlambat}</td>
                            <td className="p-2 border-r border-slate-250 font-mono text-center text-red-600 bg-red-50/5">{r.tidak_hadir}</td>
                            <td className="p-2 border-r border-slate-250 font-mono text-center">{r.izin}</td>
                            <td className="p-2 border-r border-slate-250 font-mono text-center">{r.sakit}</td>
                            <td className="p-2 border-r border-slate-250 font-mono text-center text-purple-700">{r.piket_libur}</td>
                            <td className="p-2 border-r border-slate-250 font-mono font-black text-primary-navy text-center bg-slate-50/50">{r.score}</td>
                            <td className={`p-2 font-bold ${getStatusColor(r.predicate)}`}>{r.predicate}</td>
                          </>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* SHEET: Skor Kehadiran */}
        {activeTab === "Skor Kehadiran" && (
          <div className="p-4">
            <table className="w-full border-collapse text-left border border-slate-100">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[9px] uppercase">
                  <th className="p-2 border-r border-slate-200 w-8">Rank</th>
                  <th className="p-2 border-r border-slate-200">Nama Guru</th>
                  <th className="p-2 border-r border-slate-200">Divisi</th>
                  <th className="p-2 border-r border-slate-200 text-center text-green-700">Tepat</th>
                  <th className="p-2 border-r border-slate-200 text-center text-yellow-700">Lambat</th>
                  <th className="p-2 border-r border-slate-200 text-center text-red-700">Alpha</th>
                  <th className="p-2 border-r border-slate-200 text-center">Izin</th>
                  <th className="p-2 border-r border-slate-200 text-center">Sakit</th>
                  <th className="p-2 border-r border-slate-200 text-center text-rose-700">No Out</th>
                  <th className="p-2 border-r border-slate-200 text-center font-bold text-primary-navy">Skor</th>
                  <th className="p-2 font-bold">Predikat</th>
                </tr>
              </thead>
              <tbody className="text-[10px] text-slate-700 divide-y divide-slate-100 font-medium">
                {/* Leaderboard sort rows */}
                {[...reportData.rows]
                  .sort((a, b) => (b.score || 0) - (a.score || 0))
                  .map((r: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="p-2 border-r border-slate-250 text-center font-mono font-bold bg-slate-50/20">{idx + 1}</td>
                      <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{r.full_name}</td>
                      <td className="p-2 border-r border-slate-250 font-bold">{reportFormatter.formatDivision(r.division)}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center">{r.tepat_waktu || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center">{r.terlambat || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center text-red-650">{r.tidak_hadir || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center">{r.izin || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center">{r.sakit || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono text-center text-rose-650">{r.check_out_missing || 0}</td>
                      <td className="p-2 border-r border-slate-250 font-mono font-black text-center text-primary-navy bg-gold-accent/10">{r.score || 0}</td>
                      <td className={`p-2 font-bold ${getStatusColor(r.predicate || "")}`}>{r.predicate || "-"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SHEET: Hari Libur & Status Khusus */}
        {activeTab === "Hari Libur & Status Khusus" && (
          <div className="p-4 space-y-4">
            <table className="w-full border-collapse text-left border border-slate-100">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[9px] uppercase">
                  <th className="p-2 border-r border-slate-200 w-8">No</th>
                  <th className="p-2 border-r border-slate-200">Tanggal</th>
                  <th className="p-2 border-r border-slate-200">Kategori</th>
                  <th className="p-2 border-r border-slate-200">Nama Agenda/Cuti</th>
                  <th className="p-2 border-r border-slate-200">Berlaku Untuk / Nama Guru</th>
                  <th className="p-2 border-r border-slate-200">Status Hari / Pengaruh Skor</th>
                  <th className="p-2">Catatan</th>
                </tr>
              </thead>
              <tbody className="text-[10px] text-slate-700 divide-y divide-slate-100 font-medium">
                {/* 1. Holidays */}
                {reportData.calendar_holidays && reportData.calendar_holidays.map((h: any, idx: number) => (
                  <tr key={`h-${idx}`} className="hover:bg-slate-50/50">
                    <td className="p-2 border-r border-slate-250 text-center font-mono">{idx + 1}</td>
                    <td className="p-2 border-r border-slate-250 font-mono">{reportFormatter.formatDate(h.date)}</td>
                    <td className="p-2 border-r border-slate-250 text-amber-700 font-bold">Hari Libur Sekolah</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{h.title}</td>
                    <td className="p-2 border-r border-slate-250">{reportFormatter.formatDivision(h.applies_to)}</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-slate-600">
                      {h.is_workday === 1 ? "Hari Kerja Khusus" : "Hari Libur Efektif"}
                    </td>
                    <td className="p-2 truncate max-w-xs">{h.notes || "-"}</td>
                  </tr>
                ))}
                
                {/* 2. Events */}
                {reportData.official_events && reportData.official_events.map((e: any, idx: number) => (
                  <tr key={`e-${idx}`} className="hover:bg-slate-50/50">
                    <td className="p-2 border-r border-slate-250 text-center font-mono">{idx + 1}</td>
                    <td className="p-2 border-r border-slate-250 font-mono">
                      {reportFormatter.formatDate(e.date_start)} - {reportFormatter.formatDate(e.date_end)}
                    </td>
                    <td className="p-2 border-r border-slate-250 text-green-700 font-bold">Kegiatan Resmi</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{e.title}</td>
                    <td className="p-2 border-r border-slate-250">{reportFormatter.formatDivision(e.applies_to)}</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-slate-600">
                      {e.affects_score === 1 ? "Mempengaruhi Skor" : "Bebas Skor"}
                    </td>
                    <td className="p-2 truncate max-w-xs">Lokasi: {e.location_name || "-"}</td>
                  </tr>
                ))}

                {/* 3. Special Statuses */}
                {reportData.special_statuses && reportData.special_statuses.map((s: any, idx: number) => (
                  <tr key={`s-${idx}`} className="hover:bg-slate-50/50">
                    <td className="p-2 border-r border-slate-250 text-center font-mono">{idx + 1}</td>
                    <td className="p-2 border-r border-slate-250 font-mono">
                      {reportFormatter.formatDate(s.date_start)} - {reportFormatter.formatDate(s.date_end)}
                    </td>
                    <td className="p-2 border-r border-slate-250 text-blue-700 font-bold">Status Khusus</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-primary-navy">{s.title}</td>
                    <td className="p-2 border-r border-slate-250 font-bold">{s.full_name || s.uid}</td>
                    <td className="p-2 border-r border-slate-250 font-bold text-slate-600">
                      {reportFormatter.formatStatus(s.status_type)}
                    </td>
                    <td className="p-2 truncate max-w-xs">{s.notes || "-"}</td>
                  </tr>
                ))}

                {(!reportData.calendar_holidays?.length && !reportData.official_events?.length && !reportData.special_statuses?.length) && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-semibold italic">
                      Tidak ada agenda hari libur atau status khusus pada periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
