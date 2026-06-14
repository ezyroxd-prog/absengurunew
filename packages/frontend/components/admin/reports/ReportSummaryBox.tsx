import React from "react";
import { 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertOctagon, 
  CalendarRange, 
  Percent, 
  TrendingUp, 
  Award, 
  AlertTriangle,
  Sparkles
} from "lucide-react";

interface ReportSummaryBoxProps {
  reportData: any;
}

export default function ReportSummaryBox({ reportData }: ReportSummaryBoxProps) {
  const meta = reportData?.metadata;
  const summary = reportData?.summary;
  
  if (!meta || !summary) return null;

  const isDaily = meta.report_type === "daily";
  const isMonthly = meta.report_type === "monthly";
  const isScore = meta.report_type === "score";

  const renderCard = (title: string, value: any, sub: string, icon: any, colorClass: string, bgClass: string, borderClass: string) => {
    const Icon = icon;
    return (
      <div className={`p-4 rounded-2xl border ${borderClass} ${bgClass} shadow-sm transition-all duration-200 hover:shadow-md flex items-center justify-between`}>
        <div className="space-y-1">
          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-450">{title}</span>
          <h3 className={`text-xl font-black ${colorClass} tracking-tight leading-none`}>{value}</h3>
          <span className="text-[9px] font-semibold text-slate-500">{sub}</span>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bgClass.replace('/50', '/90').replace('bg-white', 'bg-slate-50')} border ${borderClass.replace('border-', 'border-opacity-60 border-')}`}>
          <Icon className={`w-5 h-5 ${colorClass}`} />
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {isDaily && (
        <>
          {renderCard(
            "Total Guru",
            summary.total_guru,
            "Terdaftar aktif",
            Users,
            "text-primary-navy",
            "bg-white",
            "border-slate-100"
          )}
          {renderCard(
            "Hadir",
            summary.total_hadir,
            "Absensi terekam",
            CheckCircle2,
            "text-green-600",
            "bg-green-50/20",
            "border-green-100"
          )}
          {renderCard(
            "Terlambat",
            summary.total_terlambat,
            "Melewati jam masuk",
            Clock,
            "text-yellow-600",
            "bg-yellow-50/20",
            "border-yellow-100"
          )}
          {renderCard(
            "Mangkir (Alpha)",
            summary.total_tidak_hadir,
            "Tanpa keterangan",
            AlertOctagon,
            "text-red-650",
            "bg-red-50/20",
            "border-red-100"
          )}
          {renderCard(
            "Izin / Sakit",
            (summary.total_izin || 0) + (summary.total_sakit || 0),
            "Khusus / berdokumen",
            CalendarRange,
            "text-blue-600",
            "bg-blue-50/20",
            "border-blue-100"
          )}
        </>
      )}

      {isMonthly && (
        <>
          {renderCard(
            "Total Guru",
            summary.total_guru,
            "Unit/divisi terpilih",
            Users,
            "text-primary-navy",
            "bg-white",
            "border-slate-100"
          )}
          {renderCard(
            "Tepat Waktu",
            summary.total_tepat_waktu,
            "Total hari masuk tepat",
            CheckCircle2,
            "text-green-600",
            "bg-green-50/20",
            "border-green-100"
          )}
          {renderCard(
            "Terlambat",
            summary.total_terlambat,
            "Total hari terlambat",
            Clock,
            "text-yellow-600",
            "bg-yellow-50/20",
            "border-yellow-100"
          )}
          {renderCard(
            "Alpha",
            summary.total_tidak_hadir,
            "Total hari tidak hadir",
            AlertOctagon,
            "text-red-650",
            "bg-red-50/20",
            "border-red-100"
          )}
          {renderCard(
            "Kehadiran Rata",
            `${summary.avg_presence}%`,
            "Persentase kehadiran",
            Percent,
            "text-blue-600",
            "bg-blue-50/20",
            "border-blue-100"
          )}
        </>
      )}

      {isScore && (
        <>
          {renderCard(
            "Rata-rata Skor",
            summary.avg_score,
            "Skor unit/divisi",
            TrendingUp,
            "text-primary-navy",
            "bg-white",
            "border-slate-100"
          )}
          {renderCard(
            "Skor Tertinggi",
            summary.highest_score,
            "Prestasi terbaik",
            Sparkles,
            "text-green-600",
            "bg-green-50/20",
            "border-green-100"
          )}
          {renderCard(
            "Skor Terendah",
            summary.lowest_score,
            "Batas bawah divisi",
            AlertOctagon,
            "text-red-650",
            "bg-red-50/20",
            "border-red-100"
          )}
          {renderCard(
            "Sangat Baik",
            `${summary.sangat_baik_count} Guru`,
            "Skor >= 90",
            Award,
            "text-blue-600",
            "bg-blue-50/20",
            "border-blue-100"
          )}
          {renderCard(
            "Perlu Pembinaan",
            `${summary.perlu_pembinaan_count} Guru`,
            "Skor < 70",
            AlertTriangle,
            "text-orange-600",
            "bg-orange-50/20",
            "border-orange-100"
          )}
        </>
      )}
    </div>
  );
}
