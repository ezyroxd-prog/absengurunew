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

  // ── Data loaders ────────────────────────────────────────────────────────────

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await api.getAdminDashboardSummary(selectedDate);
      setStats(data);
      setLastRefresh(new Date());
    } catch (e) {
      console.error("Gagal memuat stats dashboard:", e);
    } finally {
      setLoadingStats(false);
    }
  }, [selectedDate]);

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

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadStats(),
      loadDivisionPerformance(),
      loadLeaderboard(),
      loadDirectory()
    ]);
  }, [loadStats, loadDivisionPerformance, loadLeaderboard, loadDirectory]);

  useEffect(() => {
    loadStats();
    loadDivisionPerformance();
  }, [loadStats, loadDivisionPerformance]);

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
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">
              Dashboard Pemantauan Admin
            </h2>
            <p className="text-xs text-slate-400 font-semibold font-sans mt-0.5">
              {getIndonesianFullDate(new Date(selectedDate + "T12:00:00"))}
              {" · "}Diperbarui {lastRefresh.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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

        {/* 1. Live Attendance Summary Today */}
        <LiveAttendanceSummary stats={stats} lastRefresh={lastRefresh} onRefresh={refreshAll} isLoading={loadingStats} />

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

    </div>
  );
}
