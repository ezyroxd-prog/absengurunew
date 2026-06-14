"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../../../context/authContext";
import { useRouter } from "next/navigation";
import { api } from "../../../services/api";
import { SchoolLogo } from "../../../components/SchoolLogo";
import { getIndonesianMonthName, getIndonesianFullDate } from "../../../utils/dateUtils";
import { exportToCSV, CSVExportRow } from "../../../utils/csvUtils";
import { MonthlySummary, UserProfile } from "../../../types";
import ReportExportActions from "../../../components/admin/reports/ReportExportActions";
import ReportPreviewModal from "../../../components/admin/reports/ReportPreviewModal";
import { 
  BarChart as ReBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";
import { 
  Calendar, 
  Users, 
  Download, 
  LogOut, 
  Loader2, 
  BarChart, 
  ClipboardList, 
  PieChart as PieIcon,
  Search,
  TrendingUp,
  Shield
} from "lucide-react";

export default function AdminRekapPage() {
  const { logout } = useAuth();
  const router = useRouter();

  // Selected filters
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return String(now.getMonth() + 1).padStart(2, "0"); // MM
  });
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDivision, setSelectedDivision] = useState<string>("all");

  // Data
  const [summaries, setSummaries] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const [alertModal, setAlertModal] = useState<{
    show: boolean;
    title: string;
    message: string;
  } | null>(null);

  // Stats computed from records
  const [schoolStats, setSchoolStats] = useState({
    avgAttendanceRate: 0,
    avgOnTimeRate: 0,
    totalWorkingDays: 20
  });

  // Report Export states
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [reportFormat, setReportFormat] = useState<"pdf" | "excel" | "csv">("pdf");

  const loadRekapData = async () => {
    setLoading(true);
    try {
      const activeTeachers = await api.getTeachers();
      setTeachers(activeTeachers);

      // fetch monthly rollups
      const data = await api.getMonthlySummaries(selectedMonth, selectedYear);
      setSummaries(data);

      // Calculate aggregate stats across all teachers
      if (data.length > 0) {
        let totalPresenceSum = 0;
        let totalOnTimeSum = 0;

        data.forEach(s => {
          totalPresenceSum += s.presence_percentage || 0;
          totalOnTimeSum += s.on_time_percentage || 0;
        });

        setSchoolStats({
          avgAttendanceRate: Math.round(totalPresenceSum / data.length),
          avgOnTimeRate: Math.round(totalOnTimeSum / data.length),
          totalWorkingDays: data[0]?.working_days || 20
        });
      } else {
        setSchoolStats({
          avgAttendanceRate: 0,
          avgOnTimeRate: 0,
          totalWorkingDays: 20
        });
      }

    } catch (e) {
      console.error("Gagal memuat rekam ringkasan:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRekapData();
  }, [selectedMonth, selectedYear]);

  // Filter list by user search input query and selected division
  const filteredSummaries = summaries.filter(s => {
    const matchesSearch = s.full_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDivision = selectedDivision === "all" || s.division === selectedDivision;
    return matchesSearch && matchesDivision;
  });

  // Generate aggregate CSV of the month
  const handleExportMonthCSV = () => {
    const csvRows: CSVExportRow[] = filteredSummaries.map(s => ({
      namaGuru: s.full_name,
      email: s.email,
      tanggal: `${getIndonesianMonthName(parseInt(selectedMonth))} ${selectedYear}`,
      jamMasuk: "-",
      jamKeluar: "-",
      status: `Hadir: ${s.tepat_waktu}, Terlambat: ${s.terlambat}, Alpa: ${s.tidak_hadir}`,
      wajah: `Kehadiran: ${s.presence_percentage}%`,
      lokasi: `Ketepatan Waktu: ${s.on_time_percentage}%`,
      catatanAdmin: `Working Days: ${s.working_days}, Izin: ${s.izin}, Sakit: ${s.sakit}`
    }));

    exportToCSV(`Ringkasan-Absensi-Guru-${selectedMonth}-${selectedYear}`, csvRows);
  };

  // Convert summaries into clean Recharts readable data arrays
  const chartData = filteredSummaries.map(s => ({
    name: s.full_name?.length > 10 ? s.full_name.substring(0, 10) + ".." : s.full_name,
    "Tepat Waktu": s.tepat_waktu,
    "Terlambat": s.terlambat,
    "Tidak Hadir": (s.tidak_hadir || 0) + (s.izin || 0) + (s.sakit || 0)
  }));

  // General Pie distribution data
  let totalTepat = 0;
  let totalLambat = 0;
  let totalAlpa = 0;

  summaries.forEach(s => {
    totalTepat += s.tepat_waktu || 0;
    totalLambat += s.terlambat || 0;
    totalAlpa += ((s.tidak_hadir || 0) + (s.izin || 0) + (s.sakit || 0));
  });

  const pieData = [
    { name: "Tepat Waktu", value: totalTepat, color: "#43A047" },
    { name: "Terlambat", value: totalLambat, color: "#F9A825" },
    { name: "Sakit/Izin/Alpa", value: totalAlpa, color: "#E53935" }
  ].filter(p => p.value > 0);

  const handleLogoutAction = () => {
    setConfirmModal({
      show: true,
      title: "Keluar dari Dashboard",
      message: "Apakah Anda yakin ingin keluar dari dashboard?",
      onConfirm: async () => {
        try {
          await logout();
        } catch (err) {
          console.error("Gagal logout:", err);
        }
      }
    });
  };

  return (
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans">
      {/* Admin Navbar */}
      <header className="w-full max-w-7xl mx-auto bg-primary-navy text-white px-6 py-4 flex items-center justify-between shadow-lg sticky top-0 z-40 rounded-b-3xl">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center p-1.5 shadow-md">
            <SchoolLogo size={36} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white leading-none">AbsenGuru Admin</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-1">Sekolah Alam Al-Karim</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="hidden md:flex items-center space-x-3 text-xs font-bold uppercase tracking-widest">
            <button onClick={() => router.push("/admin/dashboard")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><ClipboardList className="w-4 h-4 text-white/60" /> Dashboard</button>
            <button onClick={() => router.push("/admin/rekap")} className="text-white bg-white/10 px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm border border-white/10"><BarChart className="w-4 h-4 text-gold-accent" /> Rekap</button>
            <button onClick={() => router.push("/admin/guru")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><Users className="w-4 h-4 text-white/60" /> Kelola Guru</button>
            <button onClick={() => router.push("/admin/kegiatan-resmi")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><ClipboardList className="w-4 h-4 text-white/60" /> Kegiatan Resmi</button>
            <button onClick={() => router.push("/admin/status-khusus")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><Shield className="w-4 h-4 text-white/60" /> Cuti & Tugas</button>
          </div>

          <button 
            onClick={handleLogoutAction}
            className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-full transition-colors active:scale-95"
            title="Keluar"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main container */}
      <div className="w-full max-w-7xl mx-auto px-5 mt-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">Rekapitulasi Absensi Bulanan</h2>
            <p className="text-xs text-slate-500 mt-0.5">Analisis ringkasan komparatif bulanan kehadiran para guru.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-white rounded-xl p-2 px-3 shadow-sm border border-slate-100 text-xs">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Bulan:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="01">Januari</option>
                <option value="02">Februari</option>
                <option value="03">Maret</option>
                <option value="04">April</option>
                <option value="05">Mei</option>
                <option value="06">Juni</option>
                <option value="07">Juli</option>
                <option value="08">Agustus</option>
                <option value="09">September</option>
                <option value="10">Oktober</option>
                <option value="11">November</option>
                <option value="12">Desember</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white rounded-xl p-2 px-3 shadow-sm border border-slate-100 text-xs">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Tahun:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="2024">2024</option>
                <option value="2025">2025</option>
                <option value="2026">2026</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white rounded-xl p-2 px-3 shadow-sm border border-slate-100 text-xs">
              <span className="text-slate-400 font-semibold uppercase text-[10px]">Divisi:</span>
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                className="font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="all">Semua UNIT</option>
                <option value="tk">Masa TK</option>
                <option value="sd">Unit SD</option>
                <option value="smp">Unit SMP</option>
                <option value="sma">Unit SMA</option>
              </select>
            </div>
          </div>
        </div>

        {/* Quick Indicators */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="monthly-aggregates-cards">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-primary-navy/5 rounded-2xl flex items-center justify-center text-primary-navy">
              <Calendar className="w-6 h-6 text-gold-accent" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Total Hari Kerja</span>
              <span className="text-xl font-extrabold text-primary-navy font-sans">{schoolStats.totalWorkingDays} Hari</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-green-success/5 rounded-2xl flex items-center justify-center text-green-success">
              <TrendingUp className="w-6 h-6 text-green-success" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Rerata Kehadiran Sekolah</span>
              <span className="text-xl font-extrabold text-green-success font-sans">{schoolStats.avgAttendanceRate}%</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-yellow-warning/5 rounded-2xl flex items-center justify-center text-yellow-warning">
              <TrendingUp className="w-6 h-6 text-yellow-warning" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Persen Ketepatan Masuk</span>
              <span className="text-xl font-extrabold text-yellow-warning font-sans">{schoolStats.avgOnTimeRate}%</span>
            </div>
          </div>
        </div>

        {/* Recharts Charts */}
        {summaries.length > 0 && !loading && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="analytics_charts_deck">
            <div className="bg-white rounded-2xl p-5 shadow-level1 border border-slate-100 lg:col-span-2">
              <h3 className="text-xs font-bold text-primary-navy uppercase tracking-wider mb-4 flex items-center gap-1.5">
                <BarChart className="w-4 h-4 text-gold-accent" />
                <span>Statistik Kehadiran per Guru</span>
              </h3>
              
              <div className="w-full h-64 text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <ReBarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="Tepat Waktu" fill="#43A047" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Terlambat" fill="#F9A825" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Tidak Hadir" fill="#E53935" radius={[4, 4, 0, 0]} />
                  </ReBarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-level1 border border-slate-100 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-primary-navy uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <PieIcon className="w-4 h-4 text-gold-accent" />
                  <span>Distribusi Log Kehadiran Kampus</span>
                </h3>
                
                <div className="w-full h-44 flex items-center justify-center text-xs">
                  {pieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={65}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ fontSize: 10, borderRadius: 8 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <span className="text-slate-400">Tidak ada data distribusi</span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-50 text-[10px]">
                {pieData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between font-medium">
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span>{d.name}</span>
                    </div>
                    <span className="font-bold text-slate-700">{d.value} Log</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Toolbar Table */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4" id="monthly-summary-table-toolbar">
          <div className="relative w-full sm:max-w-xs">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="Cari nama guru..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary-navy text-xs transition-all font-sans text-slate-800"
            />
          </div>

          <ReportExportActions
            onSelectFormat={(format) => {
              setReportFormat(format);
              setShowReportModal(true);
            }}
          />
        </div>

        {loading ? (
          <div className="w-full flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-primary-navy" />
          </div>
        ) : filteredSummaries.length === 0 ? (
          <div className="w-full bg-white rounded-2xl p-10 text-center border border-dashed border-slate-200">
            <span className="text-xs text-slate-400">Tidak ada guru atau ringkasan bulanan yang cocok dengan pencarian.</span>
          </div>
        ) : (
          <>
            {/* Mobile List */}
            <div className="space-y-4 md:hidden" id="mobile-rekap-summaries">
              {filteredSummaries.map(s => (
                <div key={s.uid} className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-primary-navy">{s.full_name}</h4>
                    <span className="text-[10px] font-extrabold text-green-success font-sans bg-green-success/15 px-2 py-0.5 rounded">
                      {s.presence_percentage}% OK
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-center text-[10px] pt-1.5 border-t border-slate-50">
                    <div className="bg-green-success/10 p-1.5 rounded text-green-700">
                      <span className="font-bold block text-xs">{s.tepat_waktu}</span> Tepat
                    </div>
                    <div className="bg-yellow-warning/10 p-1.5 rounded text-yellow-700">
                      <span className="font-bold block text-xs">{s.terlambat}</span> Lambat
                    </div>
                    <div className="bg-red-danger/10 p-1.5 rounded text-red-700">
                      <span className="font-bold block text-xs">{(s.tidak_hadir || 0) + (s.izin || 0) + (s.sakit || 0)}</span> Alpa / Izin
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[9px] text-slate-400 font-semibold uppercase font-sans">
                    <span>Working Days: {s.working_days} Hari</span>
                    <span>Tepat Waktu: {s.on_time_percentage}%</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl shadow-level1 border border-slate-100 overflow-hidden" id="desktop-rekap-table">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#FAF9F5] border-b border-slate-100">
                  <tr className="text-xs uppercase text-slate-400 font-extrabold tracking-wider">
                    <th className="py-4 px-5">Bapak/Ibu Guru</th>
                    <th className="py-4 px-5 text-center">Kerja (Hari)</th>
                    <th className="py-4 px-5 text-center text-green-success">Hadir Tepat</th>
                    <th className="py-4 px-5 text-center text-yellow-warning">Terlambat</th>
                    <th className="py-4 px-5 text-center text-blue-700">Izin</th>
                    <th className="py-4 px-5 text-center text-amber-700">Sakit</th>
                    <th className="py-4 px-5 text-center text-red-danger">Alpa (Absen)</th>
                    <th className="py-4 px-5 text-center">% Kehadiran</th>
                    <th className="py-4 px-5 text-center">% Ketepatan Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                  {filteredSummaries.map(s => (
                    <tr key={s.uid} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-5 font-bold text-primary-navy">
                        {s.full_name}
                        <span className="block text-[10px] font-normal text-slate-400 font-sans">{s.email}</span>
                      </td>
                      <td className="py-3.5 px-5 text-center font-sans font-bold">{s.working_days}</td>
                      <td className="py-3.5 px-5 text-center font-sans font-extrabold text-green-success bg-green-success/5">{s.tepat_waktu}</td>
                      <td className="py-3.5 px-5 text-center font-sans font-extrabold text-yellow-warning bg-yellow-warning/5">{s.terlambat}</td>
                      <td className="py-3.5 px-5 text-center font-sans font-bold text-blue-700">{s.izin}</td>
                      <td className="py-3.5 px-5 text-center font-sans font-bold text-amber-700">{s.sakit}</td>
                      <td className="py-3.5 px-5 text-center font-sans font-extrabold text-red-danger bg-red-danger/5">{s.tidak_hadir}</td>
                      <td className="py-3.5 px-5 text-center">
                        <span className="px-2 py-0.5 rounded font-sans font-extrabold bg-green-success/10 text-green-success">
                          {s.presence_percentage}%
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className={`px-2 py-0.5 rounded font-sans font-extrabold ${
                          s.on_time_percentage >= 90 ? "bg-green-success/10 text-green-success" :
                          s.on_time_percentage >= 75 ? "bg-yellow-warning/10 text-yellow-warning" :
                          "bg-red-danger/10 text-red-danger"
                        }`}>
                          {s.on_time_percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* MOBILE BOTTOM NAVBAR */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2.5 flex justify-around max-w-md mx-auto rounded-t-2xl z-40 md:hidden">
        <button 
          onClick={() => router.push("/admin/dashboard")}
          className="flex flex-col items-center gap-1 text-[11px] font-semibold transition-all text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <div className="w-10 h-10 bg-transparent rounded-full flex items-center justify-center text-slate-400">
            <ClipboardList className="w-5 h-5" />
          </div>
          <span>Beranda</span>
        </button>
        <button 
          onClick={() => router.push("/admin/rekap")}
          className="flex flex-col items-center gap-1 text-[11px] font-bold transition-all text-primary-navy cursor-pointer"
        >
          <div className="w-10 h-10 bg-gold-accent/15 rounded-full flex items-center justify-center text-gold-accent">
            <BarChart className="w-5 h-5" />
          </div>
          <span>Rekap</span>
        </button>
        <button 
          onClick={() => router.push("/admin/guru")}
          className="flex flex-col items-center gap-1 text-[11px] font-semibold transition-all text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <div className="w-10 h-10 bg-transparent rounded-full flex items-center justify-center text-slate-400">
            <Users className="w-5 h-5" />
          </div>
          <span>Guru</span>
        </button>
      </nav>

      {/* Confirmation Modal */}
      {confirmModal && confirmModal.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 transform scale-100 transition-all duration-300">
            <h3 className="text-lg font-bold text-slate-850 mb-2 font-sans">{confirmModal.title}</h3>
            <p className="text-sm text-slate-500 mb-6 font-sans">{confirmModal.message}</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-sm font-semibold rounded-xl text-slate-500 hover:bg-slate-50 cursor-pointer transition-all"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const onConf = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await onConf();
                }}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-primary-navy text-white hover:bg-opacity-90 transition-all cursor-pointer shadow-md active:scale-95"
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      {alertModal && alertModal.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 transform scale-100 transition-all duration-300">
            <h3 className="text-lg font-bold text-slate-850 mb-2 font-sans">{alertModal.title}</h3>
            <p className="text-sm text-slate-500 mb-6 font-sans">{alertModal.message}</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setAlertModal(null)}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-primary-navy text-white hover:bg-opacity-90 transition-all cursor-pointer shadow-md active:scale-95"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Preview Center Modal */}
      <ReportPreviewModal
        show={showReportModal}
        onClose={() => setShowReportModal(false)}
        initialFormat={reportFormat}
      />
    </div>
  );
}
