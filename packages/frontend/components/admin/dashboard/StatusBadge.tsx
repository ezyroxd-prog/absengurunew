import React from "react";
import { AttendanceStatus } from "../../../types";

interface StatusBadgeProps {
  status?: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status = "belum_absen", className = "" }) => {
  let label = "Belum Absen";
  let classes = "bg-slate-100 text-slate-600 border border-slate-200";

  switch (status) {
    case "tepat_waktu":
      label = "Tepat Waktu";
      classes = "bg-emerald-50 text-emerald-700 border border-emerald-200";
      break;
    case "terlambat":
      label = "Terlambat";
      classes = "bg-amber-50 text-amber-700 border border-amber-200";
      break;
    case "izin":
      label = "Izin";
      classes = "bg-blue-50 text-blue-700 border border-blue-200";
      break;
    case "sakit":
      label = "Sakit";
      classes = "bg-orange-50 text-orange-700 border border-orange-200";
      break;
    case "tidak_hadir":
      label = "Alpha";
      classes = "bg-rose-50 text-rose-700 border border-rose-200";
      break;
    case "libur":
      label = "Libur";
      classes = "bg-indigo-50 text-indigo-700 border border-indigo-200";
      break;
    case "piket_libur":
      label = "Piket Hari Libur";
      classes = "bg-cyan-50 text-cyan-700 border border-cyan-200";
      break;
    case "cuti_disetujui":
      label = "Cuti Disetujui";
      classes = "bg-teal-50 text-teal-700 border border-teal-200";
      break;
    case "tugas_sekolah":
      label = "Tugas Sekolah";
      classes = "bg-purple-50 text-purple-700 border border-purple-200";
      break;
    case "pelatihan":
      label = "Pelatihan";
      classes = "bg-violet-50 text-violet-700 border border-violet-200";
      break;
    case "rapat_gabungan":
      label = "Rapat Gabungan";
      classes = "bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200";
      break;
    case "needs_verification":
      label = "Perlu Verifikasi";
      classes = "bg-rose-50 text-rose-700 border border-rose-200 animate-pulse";
      break;
    case "belum_aktif":
      label = "Belum Aktif";
      classes = "bg-slate-100 text-slate-400 border border-slate-200";
      break;
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${classes} ${className}`}>
      {label}
    </span>
  );
};
