import React from "react";
import { Info, FileText } from "lucide-react";
import { reportFormatter } from "../../../utils/reportFormatter";

interface CsvReportPreviewProps {
  reportData: any;
}

export default function CsvReportPreview({ reportData }: CsvReportPreviewProps) {
  const meta = reportData.metadata;
  const isDaily = meta.report_type === "daily";
  const periodText = isDaily 
    ? reportFormatter.formatDate(meta.date)
    : `${reportFormatter.getIndonesianMonthName(meta.month)} ${meta.year}`;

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

  // Map rows for display
  const displayRows = reportData.rows.map((r: any, idx: number) => {
    let statusText = "-";
    let inTime = "-";
    let outTime = "-";
    let face = "-";
    let loc = "-";
    const notes = r.notes || "-";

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

    return {
      no: idx + 1,
      name: r.full_name,
      division: reportFormatter.formatDivision(r.division),
      period: periodText,
      status: statusText,
      inTime,
      outTime,
      face,
      loc,
      notes
    };
  });

  return (
    <div className="space-y-4 font-sans text-xs">
      <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-amber-800 flex items-start gap-2">
        <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-[11px]">Preview Data Mentah CSV</p>
          <p className="text-[10px] text-amber-700 leading-relaxed font-semibold">
            Format CSV (Comma-Separated Values) dirancang untuk pemrosesan data otomatis, integrasi sistem, atau manipulasi data kustom di program spreadsheet. Baris data di bawah ini akan digabungkan menjadi file teks dengan pemisah koma saat diunduh.
          </p>
        </div>
      </div>

      <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[50vh]">
        {/* Mock CSV Header Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400" />
            <span className="font-mono text-[10px] font-bold text-slate-350">
              {meta.report_type}_report_{meta.division}_{isDaily ? meta.date : `${meta.month}_${meta.year}`}.csv
            </span>
          </div>
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
          </div>
        </div>

        {/* CSV Mock Table View */}
        <div className="overflow-auto flex-1 font-mono text-[10px] p-4 text-slate-300 whitespace-nowrap scrollbar-thin scrollbar-thumb-slate-800">
          <div className="text-amber-450 font-bold mb-2">
            {headers.join(", ")}
          </div>
          <div className="space-y-1">
            {displayRows.length === 0 ? (
              <p className="text-slate-500 italic">No records found matching filters.</p>
            ) : (
              displayRows.map((row: any, idx: number) => (
                <div key={idx} className="hover:bg-slate-800/40 py-0.5 px-1 rounded transition-colors">
                  <span className="text-slate-500">{row.no}</span>, 
                  <span className="text-sky-350">"{row.name.replace(/"/g, '""')}"</span>, 
                  <span className="text-slate-400">"{row.division}"</span>, 
                  <span className="text-slate-400">"{row.period}"</span>, 
                  <span className="text-green-350">"{row.status}"</span>, 
                  <span className="text-slate-400">"{row.inTime}"</span>, 
                  <span className="text-slate-400">"{row.outTime}"</span>, 
                  <span className="text-slate-400">"{row.face}"</span>, 
                  <span className="text-slate-400">"{row.loc}"</span>, 
                  <span className="text-slate-400">"{row.notes}"</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
