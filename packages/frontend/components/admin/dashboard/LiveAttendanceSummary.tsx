import React from "react";
import { AttendanceStats } from "../../../utils/dashboardStats";
import { Users, CheckCircle2, Clock, ShieldAlert, Heart, CalendarDays, UserCheck, AlertTriangle } from "lucide-react";

interface LiveAttendanceSummaryProps {
  stats: AttendanceStats;
  lastRefresh: Date;
  onRefresh: () => void;
  isLoading: boolean;
}

export const LiveAttendanceSummary: React.FC<LiveAttendanceSummaryProps> = ({ stats, lastRefresh, onRefresh, isLoading }) => {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };

  const getPercentage = (value: number) => {
    if (stats.total === 0) return 0;
    return Math.round((value / stats.total) * 100);
  };

  const cards = [
    {
      label: "Total Guru",
      value: stats.total,
      subText: "Aktif terdaftar",
      icon: <Users className="w-5 h-5 text-primary-navy" />,
      bg: "bg-primary-navy/5",
      border: "border-b-primary-navy",
      textColor: "text-primary-navy",
    },
    {
      label: "Sudah Masuk",
      value: stats.sudahMasuk,
      subText: `${getPercentage(stats.sudahMasuk)}% kehadiran`,
      icon: <UserCheck className="w-5 h-5 text-emerald-600" />,
      bg: "bg-emerald-50/70",
      border: "border-b-emerald-500",
      textColor: "text-emerald-700",
    },
    {
      label: "Tepat Waktu",
      value: stats.tepat,
      subText: `${getPercentage(stats.tepat)}% tepat waktu`,
      icon: <CheckCircle2 className="w-5 h-5 text-green-success" />,
      bg: "bg-green-success/5",
      border: "border-b-green-success",
      textColor: "text-green-success",
    },
    {
      label: "Terlambat",
      value: stats.terlambat,
      subText: `${getPercentage(stats.terlambat)}% terlambat`,
      icon: <Clock className="w-5 h-5 text-yellow-warning" />,
      bg: "bg-yellow-warning/5",
      border: "border-b-yellow-warning",
      textColor: "text-yellow-warning",
    },
    {
      label: "Belum Absen",
      value: stats.belum,
      subText: `${getPercentage(stats.belum)}% belum absen`,
      icon: <CalendarDays className="w-5 h-5 text-slate-500" />,
      bg: "bg-slate-50",
      border: "border-b-slate-300",
      textColor: "text-slate-600",
    },
    {
      label: "Izin",
      value: stats.izin,
      subText: `${getPercentage(stats.izin)}% berizin`,
      icon: <ShieldAlert className="w-5 h-5 text-blue-600" />,
      bg: "bg-blue-50/70",
      border: "border-b-blue-400",
      textColor: "text-blue-700",
    },
    {
      label: "Sakit",
      value: stats.sakit,
      subText: `${getPercentage(stats.sakit)}% sakit`,
      icon: <Heart className="w-5 h-5 text-orange-600" />,
      bg: "bg-orange-50/70",
      border: "border-b-orange-400",
      textColor: "text-orange-700",
    },
    {
      label: "Alpha",
      value: stats.alpha,
      subText: `${getPercentage(stats.alpha)}% alpa`,
      icon: <AlertTriangle className="w-5 h-5 text-red-danger" />,
      bg: "bg-red-danger/5",
      border: "border-b-red-danger",
      textColor: "text-red-danger",
    },
    {
      label: "Libur",
      value: stats.libur || 0,
      subText: `${getPercentage(stats.libur || 0)}% libur`,
      icon: <CalendarDays className="w-5 h-5 text-indigo-600" />,
      bg: "bg-indigo-50/70",
      border: "border-b-indigo-400",
      textColor: "text-indigo-700",
    },
    {
      label: "Piket Hari Libur",
      value: stats.piketLibur || 0,
      subText: `${getPercentage(stats.piketLibur || 0)}% piket`,
      icon: <UserCheck className="w-5 h-5 text-cyan-600" />,
      bg: "bg-cyan-50/70",
      border: "border-b-cyan-500",
      textColor: "text-cyan-700",
    },
    {
      label: "Status Khusus",
      value: (stats.cutiDisetujui || 0) + (stats.tugasSekolah || 0) + (stats.pelatihan || 0) + (stats.rapatGabungan || 0),
      subText: "Cuti, Tugas, Diklat",
      icon: <ShieldAlert className="w-5 h-5 text-purple-600" />,
      bg: "bg-purple-50/70",
      border: "border-b-purple-400",
      textColor: "text-purple-700",
    },
  ];

  return (
    <section className="bg-white rounded-3xl p-6 shadow-level1 border border-slate-100/80">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-extrabold text-primary-navy tracking-tight">
              Live Absensi Hari Ini
            </h3>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-black bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 uppercase tracking-widest shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 absolute" />
              LIVE
            </span>
          </div>
          <p className="text-xs text-slate-450 font-medium mt-1">
            Data diperbarui saat refresh / setelah aksi.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100/50 font-sans">
            <span>Diperbarui</span>
            <strong className="text-slate-600 font-bold">{formatTime(lastRefresh)} WIB</strong>
          </div>
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 py-1.5 px-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-[11px] font-bold rounded-xl shadow-sm cursor-pointer transition-all disabled:opacity-50"
          >
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c, i) => (
          <div
            key={i}
            className={`${c.bg} ${c.border} rounded-2xl p-4 border-b-4 shadow-sm flex flex-col justify-between min-h-[105px] hover:shadow-md transition-all duration-200`}
          >
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider leading-none">
                {c.label}
              </span>
              <span className="flex-shrink-0 ml-2">{c.icon}</span>
            </div>
            <div className="mt-2.5">
              <span className={`text-3xl font-black font-sans leading-none block ${c.textColor}`}>
                {c.value}
              </span>
              <span className="text-[10px] font-semibold text-slate-400/90 block mt-1">
                {c.subText}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
