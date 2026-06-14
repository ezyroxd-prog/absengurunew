"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../../context/authContext";
import { useRouter } from "next/navigation";
import { api } from "../../../services/api";
import { SchoolLogo } from "../../../components/SchoolLogo";
import TeacherProfileDrawer from "../../../components/admin/TeacherProfileDrawer";
import {
  getIndonesianFullDate,
  getJakartaDateString,
} from "../../../utils/dateUtils";
import { exportToCSV, CSVExportRow } from "../../../utils/csvUtils";
import { AttendanceRecord, AttendanceStatus, UserProfile, TeacherScore } from "../../../types";
import {
  Calendar, Download, LogOut, Loader2, BarChart,
  Edit3, XCircle, ClipboardList, RefreshCw, Trophy, Users, Clock, Shield
} from "lucide-react";

// Import modular widgets
import { LiveAttendanceSummary } from "../../../components/admin/dashboard/LiveAttendanceSummary";
import { DivisionPerformanceCards } from "../../../components/admin/dashboard/DivisionPerformanceCards";
import { PerformanceLeaderboard } from "../../../components/admin/dashboard/PerformanceLeaderboard";
import { TeacherDirectory } from "../../../components/admin/dashboard/TeacherDirectory";

// Import utilities and services
import { computeDailyStats, isBelumAbsen } from "../../../utils/dashboardStats";
import { computeDivisionStats } from "../../../services/adminDashboardService";
import { LeaderboardSortType } from "../../../utils/scoreUtils";

// ── Types ──────────────────────────────────────────────────────────────────────
type DivisionKey = "all" | "tk" | "sd" | "smp" | "sma";

function statusLabel(rec?: AttendanceRecord): string {
  if (isBelumAbsen(rec)) return "Belum Absen";
  if (rec?.status === "tepat_waktu") return "Tepat Waktu";
  if (rec?.status === "terlambat")   return "Terlambat";
  if (rec?.status === "izin")        return "Izin";
  if (rec?.status === "sakit")       return "Sakit";
  return "Tidak Hadir";
}

export default function AdminDashboardPage() {
  const { logout } = useAuth();
  const router = useRouter();
  const now = new Date();

  /* ─ Attendance data ─ */
  const [selectedDate, setSelectedDate] = useState<string>(getJakartaDateString());
  const [stats, setStats] = useState<any>({ total: 0, sudahMasuk: 0, tepat: 0, terlambat: 0, belum: 0, izin: 0, sakit: 0, alpha: 0 });
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  const [divisionStats, setDivisionStats] = useState<any[]>([]);
  const [loadingPerformance, setLoadingPerformance] = useState<boolean>(true);

  const [leaderboardItems, setLeaderboardItems] = useState<any[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(true);

  const [directoryItems, setDirectoryItems] = useState<any[]>([]);
  const [directoryCounts, setDirectoryCounts] = useState<Record<string, number>>({ all: 0, tk: 0, sd: 0, smp: 0, sma: 0 });
  const [loadingDirectory, setLoadingDirectory] = useState<boolean>(true);

  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [generatingScores, setGeneratingScores] = useState<boolean>(false);

  /* ─ Leaderboard data filters ─ */
  const [leaderboardMonth, setLeaderboardMonth] = useState<string>(
    String(now.getMonth() + 1).padStart(2, "0")
  );
  const [leaderboardYear, setLeaderboardYear] = useState<number>(now.getFullYear());
  const [leaderboardDivision, setLeaderboardDivision] = useState<string>("all");
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSortType>("score_desc");

  /* ─ Directory data filters (elevated) ─ */
  const [divisionTab, setDivisionTab] = useState<DivisionKey>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  /* ─ UI and Drawer state ─ */
  const [selectedTeacher, setSelectedTeacher] = useState<UserProfile | null>(null);
  const [selectedTeacherProfile, setSelectedTeacherProfile] = useState<{
    user: UserProfile;
    attendance: AttendanceRecord | null;
    score: TeacherScore | null;
  } | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(false);

  /* ─ Modal states ─ */
  const [editModal, setEditModal] = useState<{
    show: boolean;
    recordId: string;
    uid: string;
    namaGuru: string;
    tanggal: string;
    status: AttendanceStatus;
    checkInTime: string;
    checkOutTime: string;
    notes: string;
  } | null>(null);
  const [savingEdit, setSavingEdit]   = useState<boolean>(false);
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

  /* ─ Holiday Modal states ─ */
  const [showHolidayModal, setShowHolidayModal] = useState<boolean>(false);
  const [holidayDate, setHolidayDate] = useState<string>(selectedDate);
  const [holidayTitle, setHolidayTitle] = useState<string>("");
  const [holidayType, setHolidayType] = useState<string>("school_holiday");
  const [holidayAppliesTo, setHolidayAppliesTo] = useState<string>("all");
  const [holidayIsWorkday, setHolidayIsWorkday] = useState<number>(0);
  const [holidayNotes, setHolidayNotes] = useState<string>("");
  const [savingHoliday, setSavingHoliday] = useState<boolean>(false);

  /* ─ Verification states ─ */
  const [pendingVerifications, setPendingVerifications] = useState<any[]>([]);
  const [loadingVerifications, setLoadingVerifications] = useState<boolean>(false);

  useEffect(() => {
    if (showHolidayModal) {
      setHolidayDate(selectedDate);
    }
  }, [showHolidayModal, selectedDate]);

  // ── Data loaders ────────────────────────────────────────────────────────────

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await api.getAdminDashboardSummary(selectedDate);
      console.log("Selected dashboard date:", selectedDate);
      console.log("Holiday check result:", data.isHoliday);
      setStats(data);
      setLastRefresh(new Date());
    } catch (e) {
      console.error("Gagal memuat stats dashboard:", e);
    } finally {
      setLoadingStats(false);
    }
  }, [selectedDate]);

  const loadVerifications = useCallback(async () => {
    setLoadingVerifications(true);
    try {
      const data = await api.getCheckoutVerifications("pending");
      setPendingVerifications(data || []);
    } catch (e) {
      console.error("Gagal memuat data verifikasi check-out:", e);
    } finally {
      setLoadingVerifications(false);
    }
  }, []);

  const loadDivisionPerformance = useCallback(async () => {
    setLoadingPerformance(true);
    try {
      const [yearStr, monthStr] = selectedDate.split("-");
      const data = await api.getAdminDivisionPerformance(selectedDate, monthStr, parseInt(yearStr));
      setDivisionStats(data || []);
    } catch (e) {
      console.error("Gagal memuat performa divisi:", e);
    } finally {
      setLoadingPerformance(false);
    }
  }, [selectedDate]);

  const loadLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const data = await api.getAdminLeaderboard(leaderboardMonth, leaderboardYear, leaderboardDivision, leaderboardSort);
      setLeaderboardItems(data || []);
    } catch (e) {
      console.error("Gagal memuat leaderboard:", e);
      setLeaderboardItems([]);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, [leaderboardMonth, leaderboardYear, leaderboardDivision, leaderboardSort]);

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const data = await api.getAdminTeacherDirectory(selectedDate, divisionTab, statusFilter, searchQuery);
      setDirectoryItems(data.items || []);
      setDirectoryCounts(data.divisionCounts || { all: 0, tk: 0, sd: 0, smp: 0, sma: 0 });
    } catch (e) {
      console.error("Gagal memuat direktori:", e);
      setDirectoryItems([]);
    } finally {
      setLoadingDirectory(false);
    }
  }, [selectedDate, divisionTab, statusFilter, searchQuery]);

  useEffect(() => {
    if (directoryItems.length > 0) {
      directoryItems.forEach(({ teacher, computedStatus }) => {
        console.log(`Teacher ${teacher.full_name} (${teacher.division}): Computed display status: ${computedStatus}`);
      });
    }
  }, [directoryItems]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadStats(),
      loadDivisionPerformance(),
      loadLeaderboard(),
      loadDirectory(),
      loadVerifications()
    ]);
  }, [loadStats, loadDivisionPerformance, loadLeaderboard, loadDirectory, loadVerifications]);

  useEffect(() => {
    loadStats();
    loadDivisionPerformance();
    loadVerifications();
  }, [loadStats, loadDivisionPerformance, loadVerifications]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const id = setInterval(() => { refreshAll(); }, 60_000);
    return () => clearInterval(id);
  }, [refreshAll]);

  // Focus auto-refresh for instant updates
  useEffect(() => {
    const handleFocus = () => { refreshAll(); };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refreshAll]);

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const handleSelectTeacher = async (teacher: UserProfile) => {
    setSelectedTeacher(teacher);
    setLoadingProfile(true);
    try {
      const data = await api.getAdminTeacherProfile(teacher.uid);
      setSelectedTeacherProfile(data);
    } catch (e) {
      console.error("Gagal memuat profil guru:", e);
      setSelectedTeacherProfile({
        user: teacher,
        attendance: null,
        score: null
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  const openEdit = (teacher: UserProfile, rec?: AttendanceRecord) => {
    setSelectedTeacher(null);
    setSelectedTeacherProfile(null);
    setEditModal({
      show: true,
      recordId: rec?.id || `${teacher.uid}_${selectedDate}`,
      uid: teacher.uid,
      namaGuru: teacher.full_name,
      tanggal: selectedDate,
      status: rec?.status || "tidak_hadir",
      checkInTime: rec?.check_in_time || "",
      checkOutTime: rec?.check_out_time || "",
      notes: rec?.notes || "",
    });
  };

  const saveEdit = async () => {
    if (!editModal) return;
    setSavingEdit(true);
    try {
      await api.modifyAttendance({
        id: editModal.recordId,
        uid: editModal.uid,
        date: editModal.tanggal,
        status: editModal.status,
        check_in_time:  editModal.checkInTime  || undefined,
        check_out_time: editModal.checkOutTime || undefined,
        notes: editModal.notes || undefined,
      });
      setEditModal(null);
      await refreshAll();
    } catch {
      setAlertModal({ show: true, title: "Gagal", message: "Gagal menyimpan perubahan status absensi." });
    } finally {
      setSavingEdit(false);
    }
  };

  const generateScores = async () => {
    setGeneratingScores(true);
    try {
      await api.generateScores(leaderboardMonth, leaderboardYear);
      await refreshAll();
    } catch {
      setAlertModal({ show: true, title: "Gagal", message: "Gagal menghitung skor kinerja guru." });
    } finally {
      setGeneratingScores(false);
    }
  };

  const handleSelectDivisionCard = (key: string) => {
    setDivisionTab(key as DivisionKey);
    // Smooth scroll to the main teacher directory section
    setTimeout(() => {
      document.getElementById("teacher-directory-section")?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const exportCSV = () => {
    const rows: CSVExportRow[] = directoryItems.map(({ teacher, attendance: r }) => {
      const statusLbl = r?.status === "tepat_waktu" ? "Tepat Waktu" :
                        r?.status === "terlambat" ? "Terlambat" :
                        r?.status === "izin" ? "Izin" :
                        r?.status === "sakit" ? "Sakit" :
                        r?.status === "tidak_hadir" ? "Tidak Hadir" : "Belum Absen";
      return {
        namaGuru:     teacher.full_name,
        email:        teacher.email,
        tanggal:      selectedDate,
        jamMasuk:     r?.check_in_time  || "-",
        jamKeluar:    r?.check_out_time || "-",
        status:       statusLbl,
        wajah:        r?.face_verified_in ? "Terverifikasi" : "-",
        lokasi:       r?.is_within_area  ? "Valid" : "-",
        catatanAdmin: r?.notes || "",
      };
    });
    exportToCSV(`Absensi-Harian-${selectedDate}`, rows);
  };

  const askLogout = () =>
    setConfirmModal({
      show: true,
      title: "Keluar dari Dashboard Admin",
      message: "Apakah Anda yakin ingin keluar?",
      onConfirm: async () => { try { await logout(); } catch { /* ignore */ } },
    });

  const handleVerifyCheckout = async (attendanceId: string, status: "approved" | "rejected", notes?: string) => {
    try {
      await api.verifyCheckoutLocation(attendanceId, status, notes);
      await refreshAll();
    } catch (err: any) {
      alert("Gagal melakukan verifikasi: " + (err?.message || err));
    }
  };

  const handleVerifyCheckoutPrompt = (attendanceId: string) => {
    const notes = prompt("Masukkan alasan penolakan check-out:");
    if (notes === null) return;
    if (!notes.trim()) {
      alert("Alasan penolakan wajib diisi.");
      return;
    }
    handleVerifyCheckout(attendanceId, "rejected", notes);
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDate || !holidayTitle) {
      alert("Tanggal dan Judul Libur wajib diisi");
      return;
    }
    setSavingHoliday(true);
    try {
      await api.createCalendar({
        date: holidayDate,
        title: holidayTitle,
        type: holidayType,
        applies_to: holidayAppliesTo,
        is_workday: holidayIsWorkday,
        notes: holidayNotes
      });
      alert("Hari libur berhasil disimpan.");
      setShowHolidayModal(false);
      setHolidayTitle("");
      setHolidayNotes("");
      await refreshAll();
    } catch (err: any) {
      alert("Gagal menyimpan hari libur: " + (err?.message || err));
    } finally {
      setSavingHoliday(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans antialiased selection:bg-gold-accent/20">

      {/* ════════════ NAVBAR ════════════ */}
      <header className="w-full max-w-7xl mx-auto bg-primary-navy text-white px-5 py-3.5 flex items-center justify-between shadow-lg sticky top-0 z-40 rounded-b-3xl transition-all">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center p-1 shadow-md flex-shrink-0">
            <SchoolLogo size={30} />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-none">AbsenGuru Admin</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-0.5">Sekolah Alam Al-Karim</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest">
            <button onClick={() => router.push("/admin/dashboard")}
              className="bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-white shadow-sm transition-all duration-200">
              <ClipboardList className="w-3.5 h-3.5 text-gold-accent" /> Dashboard
            </button>
            <button onClick={() => router.push("/admin/rekap")}
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <BarChart className="w-3.5 h-3.5 text-white/60" /> Rekap
            </button>
            <button onClick={() => router.push("/admin/guru")}
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <Users className="w-3.5 h-3.5 text-white/60" /> Kelola Guru
            </button>
            <button onClick={() => router.push("/admin/kegiatan-resmi")}
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <ClipboardList className="w-3.5 h-3.5 text-white/60" /> Kegiatan Resmi
            </button>
            <button onClick={() => router.push("/admin/status-khusus")}
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <Shield className="w-3.5 h-3.5 text-white/60" /> Cuti & Tugas
            </button>
          </div>
          <button onClick={askLogout}
            className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-full transition-colors cursor-pointer"
            title="Keluar">
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>
      </header>

      {/* ════════════ BODY ════════════ */}
      <div className="w-full max-w-7xl mx-auto px-4 mt-6 space-y-6">

        {/* ─ Title & Toolbar row ─ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">
                Dashboard Pemantauan Admin
              </h2>
              {stats.isHoliday ? (
                <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
                  {stats.holidayAppliesTo === 'all' 
                    ? "Hari Libur — Tidak memengaruhi skor" 
                    : `Libur untuk Divisi ${stats.holidayAppliesTo?.toUpperCase()}`}
                </span>
              ) : (
                <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
                  Hari Kerja Efektif
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-semibold font-sans mt-0.5">
              {getIndonesianFullDate(new Date(selectedDate + "T12:00:00"))}
              {" · "}Diperbarui {lastRefresh.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowHolidayModal(true)}
              className="flex items-center gap-1.5 py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl shadow-sm cursor-pointer border border-slate-100 transition-all active:scale-95 animate-fade-in"
            >
              <Calendar className="w-3.5 h-3.5 text-gold-accent" />
              <span>Atur Hari Libur</span>
            </button>
            <div className="flex items-center gap-2 bg-white rounded-xl px-3.5 py-2 shadow-sm border border-slate-100 hover:border-slate-200 transition-all">
              <Calendar className="w-4 h-4 text-gold-accent flex-shrink-0" />
              <input type="date" value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer" />
            </div>
            <button onClick={() => refreshAll()} disabled={loadingStats || loadingPerformance || loadingLeaderboard || loadingDirectory}
              className="p-2.5 bg-white rounded-xl shadow-sm border border-slate-100 hover:bg-slate-50 text-primary-navy transition-all cursor-pointer disabled:opacity-50 hover:border-slate-200"
              title="Refresh">
              <RefreshCw className={`w-4 h-4 ${(loadingStats || loadingPerformance || loadingLeaderboard || loadingDirectory) ? "animate-spin text-slate-400" : ""}`} />
            </button>
            <button onClick={exportCSV}
              className="flex items-center gap-1.5 py-2.5 px-4 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer hover:bg-primary-navy/90 transition-all hover:scale-[1.02] active:scale-[0.98]">
              <Download className="w-3.5 h-3.5 text-gold-accent" /> Ekspor CSV
            </button>
          </div>
        </div>

        {/* Holiday Banner */}
        {stats.isHoliday && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm font-sans animate-fade-in">
            <Calendar className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-amber-800">
                Hari Libur: {stats.holidayTitle || "Libur Sekolah"}
              </h4>
              <p className="text-[11px] text-amber-700 mt-0.5 font-medium leading-relaxed">
                {stats.holidayAppliesTo === 'all' 
                  ? "Hari ini ditandai sebagai hari libur. Guru tidak akan dihitung Alpha dan skor tidak akan berkurang."
                  : `Hari ini libur untuk divisi ${stats.holidayAppliesTo?.toUpperCase()}.`}
                {stats.piketLibur > 0 && " Guru yang hadir pada hari libur akan tercatat sebagai Piket Hari Libur."}
              </p>
            </div>
          </div>
        )}

        {/* 1. Live Attendance Summary Today */}
        <LiveAttendanceSummary stats={stats} lastRefresh={lastRefresh} onRefresh={refreshAll} isLoading={loadingStats} />

        {/* Pending Check-Out Verification Section */}
        {pendingVerifications.length > 0 && (
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4 font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-primary-navy tracking-tight flex items-center gap-2">
                <Shield className="w-5 h-5 text-red-danger animate-pulse" /> Perlu Verifikasi Admin ({pendingVerifications.length})
              </h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Absensi di luar area koordinat yang diizinkan
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[9px]">
                    <th className="py-3 px-4">Nama Guru</th>
                    <th className="py-3 px-4">Divisi</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Waktu Check-Out</th>
                    <th className="py-3 px-4">Detail Lokasi</th>
                    <th className="py-3 px-4">Catatan Guru</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150/40">
                  {pendingVerifications.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-800">{item.full_name}</td>
                      <td className="py-3.5 px-4 uppercase font-extrabold text-slate-500">{item.user_division_label}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-600">
                        {(() => {
                          try {
                            const d = new Date(item.date + "T12:00:00");
                            return d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
                          } catch {
                            return item.date;
                          }
                        })()}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">{item.check_out_time} WIB</td>
                      <td className="py-3.5 px-4 text-slate-500 max-w-[200px] truncate">
                        <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border border-rose-100 mr-2">
                          Luar Area
                        </span>
                        {item.lat_out?.toFixed(6)}, {item.lng_out?.toFixed(6)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 italic max-w-[150px] truncate" title={item.notes || "-"}>
                        {item.notes || "-"}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => handleVerifyCheckout(item.id, 'approved')}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                          >
                            Setujui
                          </button>
                          <button
                            onClick={() => handleVerifyCheckoutPrompt(item.id)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                          >
                            Tolak
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. Leaderboard Skor Kinerja Guru */}
        <PerformanceLeaderboard
          items={leaderboardItems}
          selectedMonth={leaderboardMonth}
          selectedYear={leaderboardYear}
          selectedDivision={leaderboardDivision}
          selectedSort={leaderboardSort}
          onChangeMonth={setLeaderboardMonth}
          onChangeYear={setLeaderboardYear}
          onChangeDivision={setLeaderboardDivision}
          onChangeSort={setLeaderboardSort}
          onUpdateScores={generateScores}
          isUpdating={generatingScores}
          onSelectTeacher={handleSelectTeacher}
          isLoading={loadingLeaderboard}
        />

        {/* 3. Division-based Attendance Performance Cards */}
        <DivisionPerformanceCards
          divisionStats={divisionStats}
          activeDivision={divisionTab}
          onSelectDivision={handleSelectDivisionCard}
          isLoading={loadingPerformance}
        />

        {/* 4. Teacher Directory Section (Interactive tabs, table & card view) */}
        <div id="teacher-directory-section">
          <TeacherDirectory
            directoryItems={directoryItems}
            activeDivision={divisionTab}
            onSelectDivision={(div) => setDivisionTab(div as DivisionKey)}
            onSelectTeacher={handleSelectTeacher}
            onOpenEditStatus={openEdit}
            isLoading={loadingDirectory}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            statusFilter={statusFilter}
            onChangeStatus={setStatusFilter}
            divisionCounts={directoryCounts}
          />
        </div>

      </div>

      {/* ════════════ TEACHER PROFILE DRAWER ════════════ */}
      {selectedTeacher && (
        <TeacherProfileDrawer
          teacher={selectedTeacherProfile?.user || selectedTeacher}
          attendance={selectedTeacherProfile?.attendance || undefined}
          score={selectedTeacherProfile?.score || undefined}
          onClose={() => {
            setSelectedTeacher(null);
            setSelectedTeacherProfile(null);
          }}
          onEditAttendance={() => {
            const rec = selectedTeacherProfile?.attendance || undefined;
            openEdit(selectedTeacherProfile?.user || selectedTeacher, rec);
          }}
        />
      )}

      {/* ════════════ EDIT ATTENDANCE MODAL ════════════ */}
      {editModal?.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-level2 border-t-4 border-gold-accent animate-[scaleIn_0.2s_ease-out]"
            id="manual_status_modal">
            <div className="flex items-center justify-between border-b border-slate-100/80 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">Ubah Status Absensi</h3>
              <button onClick={() => setEditModal(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer leading-none">✕</button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Guru</span>
                  <span className="font-extrabold text-slate-800">{editModal.namaGuru}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Tanggal</span>
                  <span className="font-extrabold text-slate-800 font-sans">{editModal.tanggal}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status Kehadiran</label>
                <select value={editModal.status}
                  onChange={e => setEditModal({ ...editModal, status: e.target.value as AttendanceStatus })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer"
                  id="admin_status_select">
                  <option value="tepat_waktu">Tepat Waktu (Hadir)</option>
                  <option value="terlambat">Terlambat (Hadir)</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                  <option value="tidak_hadir">Tidak Hadir (Alpa)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jam Masuk (WIB)</label>
                  <input type="text" value={editModal.checkInTime} placeholder="07:15"
                    onChange={e => setEditModal({ ...editModal, checkInTime: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    id="admin_checkin_time_input" />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jam Keluar (WIB)</label>
                  <input type="text" value={editModal.checkOutTime} placeholder="16:05"
                    onChange={e => setEditModal({ ...editModal, checkOutTime: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    id="admin_checkout_time_input" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Catatan Admin</label>
                <textarea value={editModal.notes} rows={3} placeholder="Alasan atau catatan penyesuaian..."
                  onChange={e => setEditModal({ ...editModal, notes: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-semibold font-sans text-slate-800"
                  id="admin_notes_textarea" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setEditModal(null)} disabled={savingEdit}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-200 disabled:opacity-50"
                  id="cancel-edit-btn">Batal</button>
                <button type="button" onClick={saveEdit} disabled={savingEdit}
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                  id="submit-edit-btn">
                  {savingEdit ? <><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...</> : "Simpan Perubahan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ MOBILE BOTTOM NAV ════════════ */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_20px_rgba(11,42,91,0.04)] px-6 py-2 flex justify-around max-w-md mx-auto rounded-t-2xl z-40 md:hidden animate-[slideUp_0.3s_ease-out]">
        <button onClick={() => router.push("/admin/dashboard")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-primary-navy cursor-pointer">
          <div className="w-9 h-9 bg-gold-accent/15 rounded-full flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-gold-accent" />
          </div>
          <span>Beranda</span>
        </button>
        <button onClick={() => router.push("/admin/rekap")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer">
          <div className="w-9 h-9 rounded-full flex items-center justify-center">
            <BarChart className="w-5 h-5" />
          </div>
          <span>Rekap</span>
        </button>
        <button onClick={() => router.push("/admin/guru")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer">
          <div className="w-9 h-9 rounded-full flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <span>Guru</span>
        </button>
      </nav>

      {/* ════════════ CONFIRM MODAL ════════════ */}
      {confirmModal?.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-[scaleIn_0.2s_ease-out]">
            <h3 className="text-sm font-extrabold text-slate-800 mb-2">{confirmModal.title}</h3>
            <p className="text-xs text-slate-500 mb-6 font-semibold leading-relaxed">{confirmModal.message}</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl text-slate-500 hover:bg-slate-50 cursor-pointer">Batal</button>
              <button onClick={async () => { const fn = confirmModal.onConfirm; setConfirmModal(null); await fn(); }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-navy text-white cursor-pointer shadow-md hover:bg-primary-navy/90">
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ ALERT MODAL ════════════ */}
      {alertModal?.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-[scaleIn_0.2s_ease-out]">
            <h3 className="text-sm font-extrabold text-slate-800 mb-2">{alertModal.title}</h3>
            <p className="text-xs text-slate-500 mb-6 font-semibold leading-relaxed">{alertModal.message}</p>
            <div className="flex justify-end">
              <button onClick={() => setAlertModal(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-navy text-white cursor-pointer shadow-md hover:bg-primary-navy/90">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ HOLIDAY CALENDAR MODAL ════════════ */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out]">
          <form onSubmit={handleSaveHoliday} className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-level2 border-t-4 border-gold-accent animate-[scaleIn_0.2s_ease-out]">
            <div className="flex items-center justify-between border-b border-slate-100/80 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">Atur Hari Libur</h3>
              <button type="button" onClick={() => setShowHolidayModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer leading-none">✕</button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Libur</label>
                <input type="date" value={holidayDate}
                  onChange={e => setHolidayDate(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                  required />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Judul / Keterangan Libur</label>
                <input type="text" value={holidayTitle} placeholder="e.g. Libur Idul Fitri, Rapat Kerja Divisi"
                  onChange={e => setHolidayTitle(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                  required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jenis Hari</label>
                  <select value={holidayType}
                    onChange={e => setHolidayType(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                    <option value="school_holiday">Libur Sekolah</option>
                    <option value="national_holiday">Libur Nasional</option>
                    <option value="semester_break">Libur Semester</option>
                    <option value="collective_leave">Cuti Bersama</option>
                    <option value="special_event">Kegiatan Khusus</option>
                    <option value="workday_override">Hari Kerja Khusus</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Berlaku Untuk</label>
                  <select value={holidayAppliesTo}
                    onChange={e => setHolidayAppliesTo(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                    <option value="all">Semua Divisi</option>
                    <option value="tk">TK</option>
                    <option value="sd">SD</option>
                    <option value="smp">SMP</option>
                    <option value="sma">SMA</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status Hari</label>
                <select value={holidayIsWorkday}
                  onChange={e => setHolidayIsWorkday(parseInt(e.target.value))}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                  <option value={0}>Libur / Tidak Wajib Absen (Tidak Mengurangi Skor)</option>
                  <option value={1}>Hari Kerja Khusus / Wajib Absen (Dihitung Ke Skor)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Catatan</label>
                <textarea value={holidayNotes} rows={3} placeholder="Catatan tambahan (opsional)..."
                  onChange={e => setHolidayNotes(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-semibold font-sans text-slate-800" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setShowHolidayModal(false)} disabled={savingHoliday}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-200 disabled:opacity-50">
                  Batal
                </button>
                <button type="submit" disabled={savingHoliday}
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50">
                  {savingHoliday ? <><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...</> : "Simpan Hari Libur"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
