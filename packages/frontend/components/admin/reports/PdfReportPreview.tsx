import React from "react";
import { reportFormatter } from "../../../utils/reportFormatter";

interface PdfReportPreviewProps {
  reportData: any;
  signerName: string;
  signerTitle: string;
  zoom: number; // e.g. 1
}

export default function PdfReportPreview({ reportData, signerName, signerTitle, zoom }: PdfReportPreviewProps) {
  const meta = reportData.metadata;
  const summary = reportData.summary;
  const isDaily = meta.report_type === "daily";
  const isMonthly = meta.report_type === "monthly";
  const isScore = meta.report_type === "score";

  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

  const printedAtStr = reportFormatter.formatDate(meta.printed_at.split("T")[0]) + " " + meta.printed_at.split("T")[1].substring(0, 5);

  let docTitle = "LAPORAN RESMI ABSENSI GURU";
  if (isDaily) docTitle = "LAPORAN ABSENSI GURU HARIAN";
  else if (isMonthly) docTitle = "REKAP ABSENSI GURU BULANAN";
  else if (isScore) docTitle = "LAPORAN SKOR KEHADIRAN GURU";

  // Sign date
  const today = new Date();
  const indonesianMonths = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const signDateText = `${today.getDate()} ${indonesianMonths[today.getMonth()]} ${today.getFullYear()}`;

  return (
    <div 
      className="bg-slate-100 p-6 flex justify-center overflow-auto max-h-[75vh]"
    >
      <div 
        id="pdf-report-canvas"
        className="bg-white text-slate-800 p-12 shadow-2xl border border-slate-200 font-serif flex flex-col justify-between"
        style={{
          width: "210mm",
          minHeight: "297mm",
          transform: `scale(${zoom})`,
          transformOrigin: "top center",
          margin: "0 auto",
        }}
      >
        <div>
          {/* 1. Official Kop Surat */}
          <div className="flex items-center justify-between pb-4 border-b-4 border-primary-navy relative">
            {/* Logo left */}
            <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center">
              <img 
                src="/assets/logo-saa.png" 
                alt="Logo Sekolah Alam Al-Karim" 
                className="w-18 h-18 object-contain"
              />
            </div>
            
            {/* Kop content */}
            <div className="flex-1 text-center font-sans space-y-1">
              <h2 className="text-sm font-extrabold text-primary-navy leading-none tracking-wide">SMA AL-KARIM BANDAR LAMPUNG</h2>
              <p className="text-[10px] text-slate-600 font-semibold leading-tight">
                Jln. Raya Pinang Jaya, Kel. Pinang Jaya, Kec. Kemiling, Bandar Lampung
              </p>
              <p className="text-[9px] text-slate-500 font-bold leading-tight">
                NPSN: 70053634 | Email: Smaalkarimlampung@gmail.com
              </p>
              <div className="h-0.5" />
              <p className="text-[11px] font-black uppercase text-gold-accent leading-none tracking-widest">AL-KARIM LAMPUNG</p>
              <p className="text-[9px] italic font-medium text-slate-500 leading-none">“The Best Education For The Best Generation”</p>
            </div>

            {/* Empty space matching logo size for center alignment */}
            <div className="w-20 h-20 flex-shrink-0" />
            
            {/* Dual color border accent line */}
            <div className="absolute left-0 right-0 bottom-[-4px] h-[2px] bg-gold-accent" />
          </div>

          {/* 2. Document Title */}
          <div className="text-center my-6 space-y-1">
            <h1 className="text-lg font-black tracking-wide text-primary-navy uppercase">{docTitle}</h1>
            <div className="w-20 h-0.5 bg-gold-accent mx-auto" />
          </div>

          {/* 3. Metadata Panel */}
          <div className="grid grid-cols-2 gap-4 text-[10px] font-sans border border-slate-100 rounded-xl p-4 bg-slate-50/50 mb-6">
            <div className="space-y-1.5 font-medium">
              <div>
                <span className="text-slate-400 font-semibold">Periode Laporan:</span>{" "}
                <span className="text-slate-700 font-bold">{periodText}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">Unit/Divisi:</span>{" "}
                <span className="text-slate-700 font-bold">{reportFormatter.formatDivision(meta.division)}</span>
              </div>
              {isDaily && (
                <div>
                  <span className="text-slate-400 font-semibold">Status Hari:</span>{" "}
                  <span className={`font-bold ${meta.is_holiday ? "text-amber-600" : "text-green-600"}`}>
                    {meta.is_holiday ? `Libur (${meta.holiday_title})` : "Hari Kerja Efektif"}
                  </span>
                </div>
              )}
              {isMonthly && (
                <div>
                  <span className="text-slate-400 font-semibold">Total Hari Kerja:</span>{" "}
                  <span className="text-slate-700 font-bold">{meta.total_work_days} Hari</span>
                </div>
              )}
            </div>
            <div className="space-y-1.5 font-medium text-right">
              <div>
                <span className="text-slate-400 font-semibold">Dicetak Pada:</span>{" "}
                <span className="text-slate-700 font-bold">{printedAtStr}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">Dicetak Oleh:</span>{" "}
                <span className="text-slate-700 font-bold">{meta.printed_by}</span>
              </div>
              {isMonthly && (
                <div>
                  <span className="text-slate-400 font-semibold">Total Hari Libur:</span>{" "}
                  <span className="text-slate-700 font-bold">{meta.total_libur} Hari</span>
                </div>
              )}
              {isScore && (
                <div>
                  <span className="text-slate-400 font-semibold">Total Guru Aktif:</span>{" "}
                  <span className="text-slate-700 font-bold">{summary.total_guru} Guru</span>
                </div>
              )}
            </div>
          </div>

          {/* 4. Summaries Metrics */}
          <div className="mb-6">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 font-sans">Ringkasan Laporan</h3>
            <div className="grid grid-cols-5 gap-2 text-center text-[10px] font-sans font-bold">
              {isDaily && (
                <>
                  <div className="bg-slate-50 border border-slate-100 p-2.5 rounded-xl">
                    <span className="block text-slate-450 text-[8px] uppercase tracking-wider">Total Guru</span>
                    <span className="text-sm font-black text-slate-700">{summary.total_guru}</span>
                  </div>
                  <div className="bg-green-50/50 border border-green-100 p-2.5 rounded-xl">
                    <span className="block text-green-600/80 text-[8px] uppercase tracking-wider">Hadir</span>
                    <span className="text-sm font-black text-green-700">{summary.total_hadir}</span>
                  </div>
                  <div className="bg-yellow-50/50 border border-yellow-100 p-2.5 rounded-xl">
                    <span className="block text-yellow-650 text-[8px] uppercase tracking-wider">Terlambat</span>
                    <span className="text-sm font-black text-yellow-750">{summary.total_terlambat}</span>
                  </div>
                  <div className="bg-red-50/50 border border-red-100 p-2.5 rounded-xl">
                    <span className="block text-red-600/80 text-[8px] uppercase tracking-wider">Alpha</span>
                    <span className="text-sm font-black text-red-700">{summary.total_tidak_hadir}</span>
                  </div>
                  <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded-xl">
                    <span className="block text-blue-600/80 text-[8px] uppercase tracking-wider">Izin/Sakit</span>
                    <span className="text-sm font-black text-blue-700">{summary.total_izin + summary.total_sakit}</span>
                  </div>
                </>
              )}
              {isMonthly && (
                <>
                  <div className="bg-slate-50 border border-slate-100 p-2.5 rounded-xl">
                    <span className="block text-slate-450 text-[8px] uppercase tracking-wider">Total Guru</span>
                    <span className="text-sm font-black text-slate-700">{summary.total_guru}</span>
                  </div>
                  <div className="bg-green-50/50 border border-green-100 p-2.5 rounded-xl">
                    <span className="block text-green-600/80 text-[8px] uppercase tracking-wider">Tepat Waktu</span>
                    <span className="text-sm font-black text-green-700">{summary.total_tepat_waktu}</span>
                  </div>
                  <div className="bg-yellow-50/50 border border-yellow-100 p-2.5 rounded-xl">
                    <span className="block text-yellow-650 text-[8px] uppercase tracking-wider">Terlambat</span>
                    <span className="text-sm font-black text-yellow-750">{summary.total_terlambat}</span>
                  </div>
                  <div className="bg-red-50/50 border border-red-100 p-2.5 rounded-xl">
                    <span className="block text-red-600/80 text-[8px] uppercase tracking-wider">Alpha</span>
                    <span className="text-sm font-black text-red-700">{summary.total_tidak_hadir}</span>
                  </div>
                  <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded-xl">
                    <span className="block text-blue-600/80 text-[8px] uppercase tracking-wider">Presensi Rerata</span>
                    <span className="text-sm font-black text-blue-700">{summary.avg_presence}%</span>
                  </div>
                </>
              )}
              {isScore && (
                <>
                  <div className="bg-slate-50 border border-slate-100 p-2.5 rounded-xl">
                    <span className="block text-slate-450 text-[8px] uppercase tracking-wider">Skor Rerata</span>
                    <span className="text-sm font-black text-slate-700">{summary.avg_score}</span>
                  </div>
                  <div className="bg-green-50/50 border border-green-100 p-2.5 rounded-xl">
                    <span className="block text-green-600/80 text-[8px] uppercase tracking-wider">Tertinggi</span>
                    <span className="text-sm font-black text-green-700">{summary.highest_score}</span>
                  </div>
                  <div className="bg-red-50/50 border border-red-100 p-2.5 rounded-xl">
                    <span className="block text-red-600/80 text-[8px] uppercase tracking-wider">Terendah</span>
                    <span className="text-sm font-black text-red-700">{summary.lowest_score}</span>
                  </div>
                  <div className="bg-blue-50/50 border border-blue-100 p-2.5 rounded-xl">
                    <span className="block text-blue-600/80 text-[8px] uppercase tracking-wider">Sangat Baik</span>
                    <span className="text-sm font-black text-blue-700">{summary.sangat_baik_count} Guru</span>
                  </div>
                  <div className="bg-orange-50/50 border border-orange-100 p-2.5 rounded-xl">
                    <span className="block text-orange-600/80 text-[8px] uppercase tracking-wider">Pembinaan</span>
                    <span className="text-sm font-black text-orange-700">{summary.perlu_pembinaan_count} Guru</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 5. Detailed Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[9px] font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider border-y border-slate-200">
                  <th className="py-2 px-3 text-center w-8">No</th>
                  <th className="py-2 px-3">Nama Guru</th>
                  <th className="py-2 px-3 text-center">Divisi</th>
                  {isDaily && (
                    <>
                      <th className="py-2 px-3 text-center">Status</th>
                      <th className="py-2 px-3 text-center">Masuk</th>
                      <th className="py-2 px-3 text-center">Keluar</th>
                      <th className="py-2 px-3 text-center">Wajah</th>
                      <th className="py-2 px-3 text-center">Lokasi</th>
                      <th className="py-2 px-3">Catatan</th>
                    </>
                  )}
                  {isMonthly && (
                    <>
                      <th className="py-2 px-3 text-center text-green-700">Tepat</th>
                      <th className="py-2 px-3 text-center text-yellow-700">Lambat</th>
                      <th className="py-2 px-3 text-center text-red-700">Alpha</th>
                      <th className="py-2 px-3 text-center">Izin</th>
                      <th className="py-2 px-3 text-center">Sakit</th>
                      <th className="py-2 px-3 text-center">Libur</th>
                      <th className="py-2 px-3 text-center text-purple-700">Piket</th>
                      <th className="py-2 px-3 text-center font-bold text-primary-navy">Skor</th>
                      <th className="py-2 px-3 text-center font-bold">Predikat</th>
                    </>
                  )}
                  {isScore && (
                    <>
                      <th className="py-2 px-3 text-center text-green-700">Tepat</th>
                      <th className="py-2 px-3 text-center text-yellow-700">Lambat</th>
                      <th className="py-2 px-3 text-center text-red-700">Alpha</th>
                      <th className="py-2 px-3 text-center">Izin</th>
                      <th className="py-2 px-3 text-center">Sakit</th>
                      <th className="py-2 px-3 text-center text-rose-700">No Out</th>
                      <th className="py-2 px-3 text-center font-bold text-primary-navy">Skor</th>
                      <th className="py-2 px-3 text-center font-bold">Predikat</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {reportData.rows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-4 text-center text-slate-450 italic font-semibold">
                      Tidak ada data untuk filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  reportData.rows.map((r: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/30">
                      <td className="py-2 px-3 text-center font-mono font-bold">{idx + 1}</td>
                      <td className="py-2 px-3 font-bold text-primary-navy">{r.full_name}</td>
                      <td className="py-2 px-3 text-center font-bold">{reportFormatter.formatDivision(r.division)}</td>
                      {isDaily && (
                        <>
                          <td className="py-2 px-3 text-center">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                              r.status === "tepat_waktu" ? "bg-green-50 text-green-700 border border-green-100" :
                              r.status === "terlambat" ? "bg-yellow-50 text-yellow-700 border border-yellow-100" :
                              r.status === "tidak_hadir" ? "bg-red-50 text-red-700 border border-red-100" :
                              r.status === "libur" ? "bg-slate-50 text-slate-600 border border-slate-100" :
                              r.status === "piket_libur" ? "bg-purple-50 text-purple-700 border border-purple-100" :
                              "bg-blue-50 text-blue-700 border border-blue-100"
                            }`}>
                              {reportFormatter.formatStatus(r.status)}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center font-mono">{reportFormatter.formatTime(r.check_in_time)}</td>
                          <td className="py-2 px-3 text-center font-mono">{reportFormatter.formatTime(r.check_out_time)}</td>
                          <td className="py-2 px-3 text-center font-bold">{reportFormatter.formatFaceVerified(r.face_verified)}</td>
                          <td className="py-2 px-3 text-center font-bold text-[8px]">{reportFormatter.formatLocationStatus(r.location_status)}</td>
                          <td className="py-2 px-3 truncate max-w-xs">{r.notes || "-"}</td>
                        </>
                      )}
                      {isMonthly && (
                        <>
                          <td className="py-2 px-3 text-center font-mono font-semibold">{r.tepat_waktu}</td>
                          <td className="py-2 px-3 text-center font-mono font-semibold">{r.terlambat}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-red-650 bg-red-50/10">{r.tidak_hadir}</td>
                          <td className="py-2 px-3 text-center font-mono">{r.izin}</td>
                          <td className="py-2 px-3 text-center font-mono">{r.sakit}</td>
                          <td className="py-2 px-3 text-center font-mono">{r.libur}</td>
                          <td className="py-2 px-3 text-center font-mono text-purple-700">{r.piket_libur}</td>
                          <td className="py-2 px-3 text-center font-mono font-black text-primary-navy bg-slate-50/50">{r.score}</td>
                          <td className="py-2 px-3 text-center font-bold">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                              r.score >= 90 ? "bg-green-50 text-green-700" :
                              r.score >= 80 ? "bg-blue-50 text-blue-700" :
                              r.score >= 70 ? "bg-yellow-50 text-yellow-700" :
                              "bg-red-50 text-red-700"
                            }`}>
                              {r.predicate}
                            </span>
                          </td>
                        </>
                      )}
                      {isScore && (
                        <>
                          <td className="py-2 px-3 text-center font-mono font-semibold">{r.tepat_waktu}</td>
                          <td className="py-2 px-3 text-center font-mono font-semibold">{r.terlambat}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-red-650 bg-red-50/10">{r.tidak_hadir}</td>
                          <td className="py-2 px-3 text-center font-mono">{r.izin}</td>
                          <td className="py-2 px-3 text-center font-mono">{r.sakit}</td>
                          <td className="py-2 px-3 text-center font-mono text-rose-700">{r.check_out_missing}</td>
                          <td className="py-2 px-3 text-center font-mono font-black text-primary-navy bg-slate-50/50">{r.score}</td>
                          <td className="py-2 px-3 text-center font-bold">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                              r.score >= 90 ? "bg-green-50 text-green-700" :
                              r.score >= 80 ? "bg-blue-50 text-blue-700" :
                              r.score >= 70 ? "bg-yellow-50 text-yellow-700" :
                              "bg-red-50 text-red-700"
                            }`}>
                              {r.predicate}
                            </span>
                          </td>
                        </>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. Signature Area */}
        <div className="mt-12 flex justify-between items-start font-sans text-[10px]">
          <div className="w-1/3" />
          <div className="w-1/3" />
          <div className="w-1/3 text-center space-y-12">
            <div className="space-y-0.5 font-medium">
              <p className="text-slate-600">Bandar Lampung, {signDateText}</p>
              <p className="font-bold text-slate-850">{signerTitle}</p>
              <p className="text-slate-500 font-bold uppercase tracking-wider">SMA Al-Karim Bandar Lampung</p>
            </div>
            
            <div className="space-y-0.5">
              <div className="w-32 h-0.5 bg-slate-400 mx-auto" />
              <p className="font-extrabold text-primary-navy text-xs uppercase underline tracking-wide">{signerName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
