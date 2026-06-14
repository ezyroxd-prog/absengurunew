import React, { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useRouter } from "../hooks/useRouter";
import { getTeacherHistory } from "../services/dataService";
import { AttendanceRecord, AttendanceStatus, UserProfile } from "../types";
import { SchoolLogo } from "../components/SchoolLogo";
import { 
  getIndonesianMonthName, 
  getIndonesianFullDate, 
  getJakartaDateString 
} from "../utils/dateUtils";
import { 
  Calendar, 
  CalendarDays, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Home, 
  User, 
  ShieldAlert, 
  MapPin, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  FileSpreadsheet,
  AlertCircle,
  Loader2,
  Award
} from "lucide-react";

export const GuruRiwayat: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();

  // Filter criteria states
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return String(now.getMonth() + 1).padStart(2, '0'); // MM
  });
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  // Attendance states
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Stats computed from records
  const [stats, setStats] = useState({
    hadir: 0,
    terlambat: 0,
    tidakHadir: 0
  });

  const loadHistory = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const history = await getTeacherHistory(user.uid, selectedMonth, selectedYear);
      setRecords(history);

      // Calculate stats based on month
      const info = { hadir: 0, terlambat: 0, tidakHadir: 0 };
      history.forEach(h => {
        if (h.status === "tepat_waktu") {
          info.hadir += 1;
        } else if (h.status === "terlambat") {
          info.terlambat += 1;
        } else if (h.status === "tidak_hadir") {
          info.tidakHadir += 1;
        }
      });
      setStats(info);
    } catch (e) {
      console.error("Gagal memuat resep riwayat:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [user, selectedMonth, selectedYear]);

  // Navigate filters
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

  return (
    <div className="min-h-screen bg-background-cream pb-24 flex flex-col items-center">
      
      {/* Header View styled in Sleek Interface brand */}
      <header className="w-full max-w-md bg-primary-navy text-white px-5 py-4 flex items-center justify-between shadow-lg sticky top-0 z-40">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 bg-gold-accent rounded-full flex items-center justify-center p-1.5 shadow-md">
            <SchoolLogo size={36} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white leading-none">Riwayat Absensi</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-1">Sekolah Alam Al-Karim</p>
          </div>
        </div>
      </header>

      <main className="w-full max-w-md px-5 mt-6 space-y-5 flex-1">

        {/* Heading Card - Sleek Style */}
        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-slate-100 relative overflow-hidden" id="riwayat-heading-card">
          <h4 className="text-sm font-bold text-primary-navy uppercase tracking-wider">Kehadiran Bulanan</h4>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed font-semibold">
            Bapak/Ibu Guru, pantau rincian log harian kehadiran dan status verifikasi biometrik Anda di sini.
          </p>
        </div>

        {/* Month Selector Filter Card - Rounded Style */}
        <div className="bg-white rounded-[24px] p-4 shadow-sm border border-slate-100 flex items-center justify-between" id="riwayat-month-filter">
          <button 
            onClick={handlePrevMonth}
            className="p-2 cursor-pointer text-slate-400 hover:text-primary-navy rounded-lg hover:bg-slate-50 transition-colors active:scale-95"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          
          <div className="text-center font-sans">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">PERIODE</span>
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

        {/* Quick Month-Level Stats Cards */}
        <div className="grid grid-cols-3 gap-3" id="riwayat-stats-deck">
          
          <div className="bg-white rounded-2xl p-3 border-b-4 border-green-success text-center shadow-sm">
            <span className="text-2xl font-bold text-green-success block tracking-tight font-sans">{stats.hadir}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Hadir</span>
          </div>

          <div className="bg-white rounded-2xl p-3 border-b-4 border-yellow-warning text-center shadow-sm">
            <span className="text-2xl font-bold text-yellow-warning block tracking-tight font-sans">{stats.terlambat}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Terlambat</span>
          </div>

          <div className="bg-white rounded-2xl p-3 border-b-4 border-red-danger text-center shadow-sm">
            <span className="text-2xl font-bold text-red-danger block tracking-tight font-sans">{stats.tidakHadir}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Alpa</span>
          </div>

        </div>

        {/* Attendance List */}
        <div className="space-y-4" id="riwayat-logs-container">
          <div className="flex items-center justify-between pt-1">
            <h5 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Catatan Harian</h5>
            <span className="text-[10px] text-slate-400 font-bold bg-slate-100 px-2 py-0.5 rounded-full">Bulan ini: {records.length} Hari</span>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 bg-white rounded-2xl border border-slate-100 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary-navy" />
              <span className="text-xs text-slate-400">Merangkum catatan absensi...</span>
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 bg-white rounded-2xl text-center border border-dashed border-slate-200" id="empty-state">
              <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3 text-slate-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-primary-navy">Tidak Ada Riwayat</p>
              <p className="text-xs text-slate-400 mt-1 max-w-[240px]">Belum ada riwayat absensi pada bulan ini</p>
            </div>
          ) : (
            records.map((rec) => {
              // Convert SQL YYYY-MM-DD date into friendly readable "Senin, 16 Jun"
              const friendlyDate = getIndonesianFullDate(new Date(rec.date));
              const hasIn = !!rec.check_in_time;
              const hasOut = !!rec.check_out_time;

              return (
                <div 
                  key={rec.id}
                  className={`bg-white rounded-[24px] p-4.5 shadow-sm border-l-4 relative overflow-hidden ${
                    rec.status === "tepat_waktu" ? "border-green-success" :
                    rec.status === "terlambat" ? "border-yellow-warning" :
                    "border-red-danger"
                  }`}
                  id={`riwayat_card_${rec.id}`}
                >
                  {/* Status Badge in float corner */}
                  <div className="absolute right-4.5 top-4.5">
                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider ${
                      rec.status === "tepat_waktu" ? "bg-green-success/10 text-green-success" :
                      rec.status === "terlambat" ? "bg-yellow-warning/10 text-yellow-warning" :
                      "bg-red-danger/10 text-red-danger"
                    }`}>
                      {rec.status === "tepat_waktu" ? "Hadir" : 
                       rec.status === "terlambat" ? "Terlambat" : "Alpa / Izin"}
                    </span>
                  </div>

                  {/* Header Row */}
                  <div className="mb-3.5 pr-16 text-left">
                    <h6 className="text-sm font-bold text-primary-navy leading-tight">{friendlyDate.split(",")[0]}, {rec.date.split("-")[2]} {getIndonesianMonthName(parseInt(rec.date.split("-")[1])).substring(0,3)}</h6>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mt-0.5">Minggu ke-{Math.ceil(parseInt(rec.date.split("-")[2]) / 7)}</span>
                  </div>

                  {/* Detail info grids */}
                  {rec.status !== "tidak_hadir" ? (
                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-50">
                      
                      {/* Check-In Details */}
                      <div className="text-left">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                          <ChevronLeft className="w-3 h-3 text-green-success" />
                          JAM MASUK
                        </span>
                        <p className="text-sm font-extrabold text-slate-800 font-sans mt-0.5">
                          {hasIn ? `${rec.check_in_time} WIB` : "--:--"}
                        </p>
                      </div>

                      {/* Check-Out Details */}
                      <div className="text-left">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                          <ChevronRight className="w-3 h-3 text-red-danger" />
                          JAM KELUAR
                        </span>
                        <p className="text-sm font-extrabold text-slate-800 font-sans mt-0.5">
                          {hasOut ? `${rec.check_out_time} WIB` : "--:--"}
                        </p>
                      </div>

                      {/* Verification Checks indicators */}
                      <div className="col-span-2 pt-2 grid grid-cols-2 gap-2 text-[10px]">
                        
                        <div className="flex items-center gap-1 text-slate-500 bg-slate-50 p-1.5 px-2.5 rounded-lg border border-slate-100 font-bold">
                          <span className="text-slate-400">👤 Wajah:</span>
                          <span className={rec.face_verified_in ? "text-green-success" : "text-slate-400"}>
                            {rec.face_verified_in ? "Terverifikasi" : "Belum"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-slate-500 bg-slate-50 p-1.5 px-2.5 rounded-lg border border-slate-100 font-bold">
                          <span className="text-slate-400">📍 Lokasi:</span>
                          <span className={rec.is_within_area ? "text-green-success" : "text-slate-400"}>
                            {rec.is_within_area ? "Dalam Area" : "Belum"}
                          </span>
                        </div>

                      </div>

                    </div>
                  ) : (
                    <div className="text-[10px] text-red-700 bg-red-50 p-3 rounded-lg border border-red-100/40 font-semibold flex items-start gap-1.5 mt-2">
                      <AlertCircle className="w-4 h-4 text-red-danger flex-shrink-0 mt-0.5" />
                      <span>{rec.notes || "Tidak hadir kerja tanpa mendaftarkan scan wajah & wilayah GPS sekolah."}</span>
                    </div>
                  )}

                  {/* Admin modification indicator */}
                  {rec.modified_by_admin && (
                    <div className="mt-2.5 pt-1.5 border-t border-slate-100 flex items-center gap-1.5 text-[9px] text-gold-accent font-bold uppercase tracking-wider">
                      <CheckCircle2 className="w-3.5 h-3.5 text-gold-accent" />
                      <span>Absensi Diubah Admin</span>
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>
      </main>

      {/* BOTTOM FIXED NAVIGATION BAR - SLEEK BLUE DESIGN */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2 flex justify-around max-w-md mx-auto rounded-t-3xl z-40">
        <button 
          onClick={() => navigate("/guru/home")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy">
            <Clock className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Beranda</span>
        </button>
        <button 
          onClick={() => navigate("/guru/riwayat")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-primary-navy/10 rounded-full flex items-center justify-center text-primary-navy">
            <Calendar className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Riwayat</span>
        </button>
        <button 
          onClick={() => navigate("/guru/skor")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy">
            <Award className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Skor</span>
        </button>
      </nav>

    </div>
  );
};
