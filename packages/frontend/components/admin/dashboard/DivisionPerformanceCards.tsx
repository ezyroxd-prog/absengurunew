import React from "react";
import { DivisionStats } from "../../../services/adminDashboardService";

interface DivisionPerformanceCardsProps {
  divisionStats: DivisionStats[];
  activeDivision: string;
  onSelectDivision: (key: string) => void;
  isLoading?: boolean;
}

export const DivisionPerformanceCards: React.FC<DivisionPerformanceCardsProps> = ({
  divisionStats,
  activeDivision,
  onSelectDivision,
  isLoading,
}) => {
  const divisionColors: Record<string, { bg: string; border: string; text: string; barBg: string; activeRing: string }> = {
    tk: {
      bg: "bg-emerald-50/40",
      border: "border-emerald-100",
      text: "text-emerald-700",
      barBg: "bg-emerald-600",
      activeRing: "ring-2 ring-emerald-500 ring-offset-2",
    },
    sd: {
      bg: "bg-sky-50/40",
      border: "border-sky-100",
      text: "text-sky-700",
      barBg: "bg-sky-600",
      activeRing: "ring-2 ring-sky-500 ring-offset-2",
    },
    smp: {
      bg: "bg-violet-50/40",
      border: "border-violet-100",
      text: "text-violet-700",
      barBg: "bg-violet-600",
      activeRing: "ring-2 ring-violet-500 ring-offset-2",
    },
    sma: {
      bg: "bg-amber-50/40",
      border: "border-amber-100",
      text: "text-amber-700",
      barBg: "bg-amber-600",
      activeRing: "ring-2 ring-amber-500 ring-offset-2",
    },
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-primary-navy tracking-tight">
          Performa Absensi per Divisi
        </h3>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Klik kartu untuk memfilter
        </span>
      </div>

      {/* Horizontal Scroll on Mobile, 4-col Grid on Desktop */}
      <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-4 scrollbar-none">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex-shrink-0 w-72 md:w-auto bg-white border border-slate-100 rounded-3xl p-5 shadow-sm min-h-[180px] animate-pulse relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1.5 bg-slate-200" />
              <div className="h-4 bg-slate-200 rounded w-1/2 mb-4" />
              <div className="space-y-2 mb-4">
                <div className="h-3 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
              <div className="h-2 bg-slate-100 rounded w-full" />
            </div>
          ))
        ) : (
          divisionStats.map(d => {
          const style = divisionColors[d.key];
          const isActive = activeDivision === d.key;
          const totalAbsent = d.notCheckedInToday;

          return (
            <div
              key={d.key}
              onClick={() => onSelectDivision(d.key)}
              className={`flex-shrink-0 w-72 md:w-auto bg-white border border-slate-100 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer select-none relative overflow-hidden
                ${isActive ? style.activeRing : "hover:border-slate-200"}
              `}
            >
              {/* Top Accent background */}
              <div className={`absolute top-0 inset-x-0 h-1.5 ${style.barBg}`} />

              {/* Title & Icon */}
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{d.icon}</span>
                  <h4 className="font-extrabold text-sm text-primary-navy">
                    Divisi {d.label}
                  </h4>
                </div>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>
                  {d.totalTeachers} Guru Aktif
                </span>
              </div>

              {/* Attendance metrics counts */}
              <div className="text-[11px] font-semibold text-slate-500 mb-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span>Hadir Hari Ini:</span>
                  <span className="text-slate-800 font-extrabold">
                    {d.presentToday} <span className="text-slate-400 font-medium font-sans">({d.lateToday} Lambat)</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Belum Absen / Alpha:</span>
                  <span className="text-slate-800 font-extrabold">{totalAbsent}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Izin / Sakit:</span>
                  <span className="text-slate-800 font-extrabold">
                    {d.izinToday + d.sakitToday}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-50 font-extrabold text-slate-700 text-xs mt-1.5">
                  <span>Rerata Skor Bulanan:</span>
                  <span className={`${style.text} font-black font-sans`}>{d.averageScore}</span>
                </div>
              </div>

              {/* Attendance progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                  <span>Laju Kehadiran Hari Ini</span>
                  <span className="font-sans text-slate-700 font-black">{d.attendanceRate}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${style.barBg}`}
                    style={{ width: `${d.attendanceRate}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })
        )}
      </div>
    </section>
  );
};
