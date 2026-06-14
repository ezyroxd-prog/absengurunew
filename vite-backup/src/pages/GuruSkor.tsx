import React, { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useRouter } from "../hooks/useRouter";
import { getTeacherScore, generateMonthlyTeacherScore } from "../services/dataService";
import { SchoolLogo } from "../components/SchoolLogo";
import { getIndonesianMonthName } from "../utils/dateUtils";
import { 
  Award, 
  Calendar, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle, 
  AlertTriangle,
  Loader2,
  TrendingUp,
  FileText,
  User
} from "lucide-react";

export const GuruSkor: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return String(now.getMonth() + 1).padStart(2, '0'); // MM
  });
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [scoreData, setScoreData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchScore = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Generate or retrieve the score
      const data = await generateMonthlyTeacherScore(user.uid, selectedMonth, selectedYear);
      setScoreData(data);
    } catch (error) {
      console.error("Gagal mendapatkan skor guru:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScore();
  }, [user, selectedMonth, selectedYear]);

  const handlePrevMonth = () => {
    let rawMonth = parseInt(selectedMonth) - 1;
    if (rawMonth < 1) {
      rawMonth = 12;
      setSelectedYear(p => p - 1);
    }
    setSelectedMonth(String(rawMonth).padStart(2, '0'));
  };

  const handleNextMonth = () => {
    let rawMonth = parseInt(selectedMonth) + 1;
    if (rawMonth > 12) {
      rawMonth = 1;
      setSelectedYear(p => p + 1);
    }
    setSelectedMonth(String(rawMonth).padStart(2, '0'));
  };

  // Predicate-based color configurations
  const getScoreTheme = (score: number) => {
    if (score >= 90) {
      return {
        bg: "bg-green-500/10",
        border: "border-green-500",
        text: "text-green-600",
        badge: "bg-green-500 text-white",
        ring: "border-green-500/30"
      };
    } else if (score >= 80) {
      return {
        bg: "bg-emerald-500/10",
        border: "border-emerald-500",
        text: "text-emerald-600",
        badge: "bg-emerald-500 text-white",
        ring: "border-emerald-500/30"
      };
    } else if (score >= 70) {
      return {
        bg: "bg-yellow-500/10",
        border: "border-yellow-500",
        text: "text-yellow-600",
        badge: "bg-yellow-500 text-slate-900",
        ring: "border-yellow-500/30"
      };
    } else if (score >= 60) {
      return {
        bg: "bg-orange-500/10",
        border: "border-orange-500",
        text: "text-orange-600",
        badge: "bg-orange-500 text-white",
        ring: "border-orange-500/30"
      };
    } else {
      return {
        bg: "bg-red-500/10",
        border: "border-red-500",
        text: "text-red-600",
        badge: "bg-red-500 text-white",
        ring: "border-red-500/30"
      };
    }
  };

  const theme = scoreData ? getScoreTheme(scoreData.score) : {
    bg: "bg-gray-100",
    border: "border-gray-300",
    text: "text-gray-500",
    badge: "bg-gray-400 text-white",
    ring: "border-gray-300"
  };

  return (
    <div className="min-h-screen bg-background-cream pb-24 flex flex-col items-center" id="guru_skor_page">
      {/* Header View */}
      <header className="w-full max-w-md bg-primary-navy text-white px-5 py-4 flex items-center justify-between shadow-lg sticky top-0 z-40">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 bg-gold-accent rounded-full flex items-center justify-center p-1.5 shadow-md">
            <SchoolLogo size={36} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white leading-none">Skor Kinerja</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-1">Sekolah Alam Al-Karim</p>
          </div>
        </div>
      </header>

      <main className="w-full max-w-md px-5 mt-6 space-y-5 flex-1">
        {/* Intro */}
        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-slate-100 text-left">
          <h4 className="text-sm font-bold text-primary-navy uppercase tracking-wider mb-1.5">Skor Penilaian Guru</h4>
          <p className="text-xs text-slate-500 leading-relaxed font-semibold">
            Sistem evaluasi kehadiran mandiri berbasis poin untuk meningkatkan kinerja pengajaran Guru di Sekolah Alam Al-Karim.
          </p>
        </div>

        {/* Period Selector */}
        <div className="bg-white rounded-[24px] p-4 shadow-sm border border-slate-100 flex items-center justify-between" id="score-period-selector">
          <button 
            onClick={handlePrevMonth}
            className="p-2 cursor-pointer text-slate-400 hover:text-primary-navy rounded-lg hover:bg-slate-50 transition-colors active:scale-95"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          
          <div className="text-center font-sans">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">PERIODE PENILAIAN</span>
            <span className="text-sm font-extrabold text-primary-navy">
              {getIndonesianMonthName(parseInt(selectedMonth))} {selectedYear}
            </span>
          </div>

          <button 
            onClick={handleNextMonth}
            className="p-2 cursor-pointer text-slate-400 hover:text-primary-navy rounded-lg hover:bg-slate-50 transition-colors active:scale-95"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-[32px] p-12 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-gold-accent" />
            <span className="text-xs text-slate-400">Menghitung poin kinerjamu...</span>
          </div>
        ) : scoreData ? (
          <div className="space-y-5">
            {/* BIG SCORE DOCK */}
            <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 text-center flex flex-col items-center relative overflow-hidden">
              <div className="absolute top-4 right-4">
                <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${theme.badge}`}>
                  {scoreData.predicate}
                </span>
              </div>

              {/* Progress Circle Visual */}
              <div className="my-4 relative">
                <div className={`w-36 h-36 rounded-full border-8 ${theme.ring} flex flex-col items-center justify-center`}>
                  <span className="text-4xl font-mono font-extrabold text-primary-navy">{scoreData.score}</span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mt-1">POIN KINERJA</span>
                </div>
              </div>

              <div className="w-full border-t border-slate-100 pt-4 mt-2">
                <h5 className="text-sm font-bold text-slate-800">Bapak/Ibu {user?.full_name}</h5>
                <p className="text-xs text-slate-400 mt-0.5 uppercase tracking-wider font-semibold">Divisi: {scoreData.division_label || "SD"}</p>
                <div className="flex justify-center gap-6 mt-4 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-bold">Kehadiran</span>
                    <span className="text-base font-bold text-primary-navy">{scoreData.attendance_percentage}%</span>
                  </div>
                  <div className="border-l border-slate-100 pl-6">
                    <span className="text-slate-400 block text-[9px] uppercase tracking-wider font-bold">Ketepatan Waktu</span>
                    <span className="text-base font-bold text-primary-navy">{scoreData.punctuality_percentage}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* BREAKDOWN METRICS */}
            <div className="bg-white rounded-[24px] p-5 shadow-sm border border-slate-100 text-left">
              <h5 className="text-xs font-bold text-primary-navy uppercase tracking-widest mb-4 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <TrendingUp className="w-3.5 h-3.5 text-gold-accent" />
                Rincian Analisis Log Kehadiran
              </h5>
              
              <div className="grid grid-cols-2 gap-3.5 text-xs font-semibold">
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Tepat Waktu</span>
                  <span className="text-base font-mono font-bold text-green-success">{scoreData.total_tepat_waktu}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Terlambat</span>
                  <span className="text-base font-mono font-bold text-yellow-warning">{scoreData.total_terlambat}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Izin</span>
                  <span className="text-base font-mono font-bold text-blue-500">{scoreData.total_izin}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Sakit</span>
                  <span className="text-base font-mono font-bold text-purple-500">{scoreData.total_sakit}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Alpa</span>
                  <span className="text-base font-mono font-bold text-red-danger">{scoreData.total_tidak_hadir}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-between items-center border border-slate-100">
                  <span className="text-slate-400">Lupa Check-out</span>
                  <span className="text-base font-mono font-bold text-amber-600">{scoreData.total_check_out_missing}</span>
                </div>
              </div>

              <div className="mt-4 bg-amber-50 rounded-xl p-3 text-[11px] text-amber-800 leading-relaxed border border-amber-100 flex items-start gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  Skor dihitung dari total 100 poin kerja dengan rincian deduksi: Terlambat (-3), Alpa (-8), Izin (-2), Sakit (-1), dan Lupa jam pulang/check-out (-1).
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-[32px] p-12 shadow-sm border border-slate-100 text-center flex flex-col items-center">
            <Award className="w-12 h-12 text-slate-300 mb-2" />
            <p className="text-sm font-bold text-primary-navy">Skor Belum Tersedia</p>
            <p className="text-xs text-slate-400 mt-1">Belum ada penilaian kinerjamu pada bulan ini.</p>
          </div>
        )}
      </main>

      {/* BOTTOM FIXED NAVIGATION BAR - SLEEK BLUE DESIGN */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2 flex justify-around max-w-md mx-auto rounded-t-3xl z-40">
        <button 
          onClick={() => navigate("/guru/home")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy animate-none">
            <Clock className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Beranda</span>
        </button>
        <button 
          onClick={() => navigate("/guru/riwayat")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy">
            <Calendar className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Riwayat</span>
        </button>
        <button 
          onClick={() => navigate("/guru/skor")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-primary-navy/10 rounded-full flex items-center justify-center text-primary-navy">
            <Award className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Skor</span>
        </button>
      </nav>
    </div>
  );
};
