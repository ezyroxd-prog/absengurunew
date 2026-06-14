import React from "react";
import { AttendanceStatus } from "../../../types";

interface StatusBadgeProps {
  status?: AttendanceStatus | "belum_absen";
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
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${classes} ${className}`}>
      {label}
    </span>
  );
};
