"use client";

import React, { useState, useEffect } from "react";
import { UserProfile, AttendanceRecord, TeacherScore, AttendanceStatus } from "../../types";
import { api } from "../../services/api";
import { TeacherAvatar } from "./dashboard/TeacherAvatar";
import { DivisionBadge } from "./dashboard/DivisionBadge";
import { StatusBadge } from "./dashboard/StatusBadge";
import {
  X, Phone, Mail, Clock, CheckCircle, XCircle,
  Edit3, Trophy, Calendar, Sparkles, Shield, ToggleLeft, ToggleRight, Loader2,
  Trash2, Archive, RefreshCw, KeyRound, CheckSquare, AlertTriangle, UserCheck, ShieldCheck,
  ChevronDown, ChevronUp
} from "lucide-react";
import { getIndonesianFullDate } from "../../utils/dateUtils";
import { getTeacherScoreHistory, generateMonthlyTeacherScore } from "../../services/teacherScoreService";

interface TeacherProfileDrawerProps {
  teacher: UserProfile;
  open?: boolean; // Added for compatibility
  attendance?: AttendanceRecord;
  score?: TeacherScore;
  onClose: () => void;
  onEditAttendance?: () => void; // Optional dashboard action

  // Admin Management callbacks
  isAdminManagement?: boolean;
  onEditTeacher?: (t: UserProfile) => void;
  onReEnrollFace?: (t: UserProfile) => void;
  onToggleActive?: (t: UserProfile) => void;
  onArchiveTeacher?: (t: UserProfile) => void;
  onRestoreTeacher?: (t: UserProfile) => void;
  onDeletePermanent?: (t: UserProfile) => void;
}

export default function TeacherProfileDrawer({
  teacher,
  open = true, // default to true
  attendance,
  score,
  onClose,
  onEditAttendance,
  isAdminManagement = false,
  onEditTeacher,
  onReEnrollFace,
  onToggleActive,
  onArchiveTeacher,
  onRestoreTeacher,
  onDeletePermanent,
}: TeacherProfileDrawerProps) {
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Step 2 & 6 States
  const [scoreHistory, setScoreHistory] = useState<any[]>([]);
  const [scoreLoading, setScoreLoading] = useState<boolean>(false);
  const [scoreError, setScoreError] = useState<string>("");

  // Admin controls
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return String(now.getMonth() + 1).padStart(2, "0");
  });
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const now = new Date();
    return now.getFullYear();
  });
  const [generatingScore, setGeneratingScore] = useState<boolean>(false);
  const [generationMessage, setGenerationMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Expand accordion/detail state
  const [expandedScoreId, setExpandedScoreId] = useState<string | null>(null);

  // Load Score History When Drawer Opens (Step 2 & Step 7 console logs)
  useEffect(() => {
    if (!open || !teacher?.uid) return;

    async function loadScoreHistory() {
      try {
        setScoreLoading(true);
        setScoreError("");
        const data = await getTeacherScoreHistory(teacher.uid);
        setScoreHistory(data);
        
        // Development mode console logs (Step 7)
        if (process.env.NODE_ENV === "development") {
          console.log("Selected teacher UID:", teacher?.uid);
          console.log("Loaded score history:", data);
        }
        
        // Log if query returns empty (Step 7)
        if (data.length === 0) {
          if (process.env.NODE_ENV === "development") {
            console.warn("No score history found for teacher uid:", teacher.uid);
          }
        }
      } catch (error) {
        console.error("Failed to load teacher score history:", error);
        setScoreError("Gagal memuat riwayat kredit skor.");
      } finally {
        setScoreLoading(false);
      }
    }

    loadScoreHistory();
  }, [open, teacher?.uid]);

  // Helper score reload
  const reloadScoreHistory = async () => {
    try {
      const data = await getTeacherScoreHistory(teacher.uid);
      setScoreHistory(data);
    } catch (error) {
      console.error("Failed to reload teacher score history:", error);
    }
  };

  // Generate Score Handler (Step 6)
  const handleGenerateScore = async (monthStr: string, yearVal: number) => {
    setGeneratingScore(true);
    setGenerationMessage(null);
    try {
      await generateMonthlyTeacherScore(teacher.uid, monthStr, yearVal);
      setGenerationMessage({ type: "success", text: "Skor guru berhasil diperbarui." });
      
      // Reload score history after success
      await reloadScoreHistory();
    } catch (err: any) {
      console.error("Gagal memperbarui skor guru:", err);
      setGenerationMessage({ type: "error", text: err?.message || "Gagal memperbarui skor guru." });
    } finally {
      setGeneratingScore(false);
    }
  };

  const [showSpecialStatusForm, setShowSpecialStatusForm] = useState<boolean>(false);
  const [statusDateStart, setStatusDateStart] = useState<string>("");
  const [statusDateEnd, setStatusDateEnd] = useState<string>("");
  const [statusType, setStatusType] = useState<string>("cuti_disetujui");
  const [statusTitle, setStatusTitle] = useState<string>("");
  const [statusScoreEffect, setStatusScoreEffect] = useState<string>("no_penalty");
  const [statusNotes, setStatusNotes] = useState<string>("");
  const [submittingStatus, setSubmittingStatus] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [specialStatusesList, setSpecialStatusesList] = useState<any[]>([]);
  const [loadingStatuses, setLoadingStatuses] = useState<boolean>(false);

  const loadSpecialStatuses = async () => {
    if (!teacher?.uid) return;
    try {
      setLoadingStatuses(true);
      const data = await api.getSpecialStatuses(teacher.uid);
      setSpecialStatusesList(data || []);
    } catch (e) {
      console.error("Failed to load special statuses:", e);
    } finally {
      setLoadingStatuses(false);
    }
  };

  useEffect(() => {
    if (open && teacher?.uid) {
      loadSpecialStatuses();
    }
  }, [open, teacher?.uid]);

  const handleStatusTypeChange = (type: string) => {
    setStatusType(type);
    if (['izin', 'sakit'].includes(type)) {
      setStatusScoreEffect('small_penalty');
    } else {
      setStatusScoreEffect('no_penalty');
    }
  };

  const handleSaveSpecialStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusDateStart || !statusDateEnd || !statusTitle) {
      setStatusMessage({ type: "error", text: "Mohon lengkapi semua parameter wajib." });
      return;
    }

    setSubmittingStatus(true);
    setStatusMessage(null);
    try {
      await api.createSpecialStatus({
        uid: teacher.uid,
        date_start: statusDateStart,
        date_end: statusDateEnd,
        status_type: statusType,
        title: statusTitle,
        score_effect: statusScoreEffect,
        notes: statusNotes
      });
      setStatusMessage({ type: "success", text: "Status khusus berhasil ditambahkan." });
      
      // Reset inputs
      setStatusDateStart("");
      setStatusDateEnd("");
      setStatusTitle("");
      setStatusNotes("");
      
      // Reload list and score history
      await loadSpecialStatuses();
      await reloadScoreHistory();
      
      // Close form after a short delay
      setTimeout(() => {
        setShowSpecialStatusForm(false);
        setStatusMessage(null);
      }, 1500);
    } catch (err: any) {
      console.error("Gagal menyimpan status khusus:", err);
      setStatusMessage({ type: "error", text: err?.message || "Gagal menyimpan status khusus." });
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleDeleteSpecialStatus = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus status khusus ini?")) return;
    try {
      await api.deleteSpecialStatus(id);
      await loadSpecialStatuses();
      await reloadScoreHistory();
    } catch (err: any) {
      alert("Gagal menghapus status khusus: " + (err?.message || err));
    }
  };

  // Keyboard accessibility: Close with Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Load last 7 days mini history dynamically
  useEffect(() => {
    const loadHistory = async () => {
      setLoadingHistory(true);
      try {
        const now = new Date();
        const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
        const currentYear = now.getFullYear();
        const data = await api.getTeacherHistory(teacher.uid, currentMonth, currentYear);
        
        // Sort descending by date and take first 7
        const sorted = (Array.isArray(data) ? data : [])
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 7);
          
        setHistory(sorted);
      } catch (err) {
        console.error("Gagal memuat riwayat kehadiran guru:", err);
      } finally {
        setLoadingHistory(false);
      }
    };

    loadHistory();
  }, [teacher.uid]);

  const hasCheckedIn = !!attendance?.check_in_time;
  const isTeacherActive = !!teacher.is_active;
  const isTeacherArchived = !!teacher.is_deleted;

  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr + "T12:00:00");
      return d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateTimeStr: string | undefined) => {
    if (!dateTimeStr) return "—";
    try {
      const d = new Date(dateTimeStr);
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }) + " WIB";
    } catch {
      return dateTimeStr;
    }
  };

  const getMonthName = (month: string | number) => {
    const monthNames: Record<number, string> = {
      1: "Januari", 2: "Februari", 3: "Maret", 4: "April",
      5: "Mei", 6: "Juni", 7: "Juli", 8: "Agustus",
      9: "September", 10: "Oktober", 11: "November", 12: "Desember"
    };
    const monthNum = typeof month === "string" ? parseInt(month, 10) : month;
    return monthNames[monthNum] || String(month);
  };

  const getScoreBadgeStyles = (score: number | undefined, predicate: string | undefined) => {
    if (score === undefined || score === null || isNaN(score)) {
      return {
        bg: "bg-slate-50 text-slate-500 border-slate-200",
        text: "-"
      };
    }
    const pred = predicate || "-";
    if (pred === "Sangat Baik") {
      return { bg: "bg-emerald-50 text-emerald-700 border-emerald-100", text: pred };
    } else if (pred === "Baik") {
      return { bg: "bg-indigo-50 text-indigo-700 border-indigo-100", text: pred };
    } else if (pred === "Cukup") {
      return { bg: "bg-amber-50 text-amber-700 border-amber-100", text: pred };
    } else if (pred === "Perlu Pembinaan") {
      return { bg: "bg-orange-50 text-orange-700 border-orange-100", text: pred };
    } else if (pred === "Perhatian Khusus") {
      return { bg: "bg-rose-50 text-rose-700 border-rose-100", text: pred };
    } else {
      return { bg: "bg-slate-50 text-slate-500 border-slate-200", text: pred };
    }
  };

  const latestScore = scoreHistory[0];

  const getPrevMonthAndYear = (monthStr: string, yearVal: number) => {
    let m = parseInt(monthStr, 10);
    let y = yearVal;
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
    return {
      month: String(m).padStart(2, "0"),
      year: y
    };
  };

  let trendText = "";
  let trendClass = "text-slate-500 bg-slate-50 border-slate-100 font-sans";

  if (latestScore) {
    const prev = getPrevMonthAndYear(latestScore.month, latestScore.year);
    const prevMonthScore = scoreHistory.find(
      (s) => Number(s.month) === Number(prev.month) && s.year === prev.year
    );
    if (prevMonthScore) {
      const diff = latestScore.score - prevMonthScore.score;
      if (diff > 0) {
        trendText = `Naik +${diff} dari bulan lalu`;
        trendClass = "text-emerald-700 bg-emerald-50 border-emerald-100 font-sans";
      } else if (diff < 0) {
        trendText = `Turun ${diff} dari bulan lalu`;
        trendClass = "text-rose-700 bg-rose-50 border-rose-100 font-sans";
      } else {
        trendText = "Stabil dari bulan lalu";
        trendClass = "text-blue-700 bg-blue-50 border-blue-100 font-sans";
      }
    } else {
      trendText = "Belum ada pembanding bulan sebelumnya.";
    }
  } else {
    trendText = "Belum ada pembanding bulan sebelumnya.";
  }

  const isFaceEnrolled = !!(teacher.face_descriptor && teacher.face_descriptor.length === 128);

  return (
    <>
      {/* Backdrop for click-outside close */}
      <div
        className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out] cursor-pointer"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel: slide from right on desktop, up from bottom on mobile */}
      <aside
        className={`
          fixed z-[70] bg-background-cream overflow-y-auto flex flex-col shadow-2xl transition-all duration-300
          /* Mobile: full screen modal or bottom sheet */
          bottom-0 left-0 right-0 ${isAdminManagement ? 'h-full rounded-none' : 'h-[88vh] rounded-t-3xl'} animate-[slideInUp_0.3s_ease-out]
          /* Desktop: right panel */
          md:inset-y-0 md:right-0 md:left-auto md:h-full md:w-[440px] md:max-w-[95vw] md:rounded-l-3xl md:rounded-tr-none md:rounded-br-none md:animate-[slideInRight_0.3s_ease-out]
        `}
        role="dialog"
        aria-modal="true"
        aria-label={`Profil lengkap ${teacher.full_name}`}
      >
        {/* Mobile drag handle indicator */}
        {!isAdminManagement && (
          <div className="flex justify-center pt-3 pb-1 md:hidden flex-shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-200" />
          </div>
        )}

        {/* Drawer Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-6 py-4.5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-xs font-black text-primary-navy uppercase tracking-widest">Detail Profil Guru</h2>
            <p className="text-[10px] text-slate-400 font-semibold font-sans mt-0.5">ID: {teacher.uid}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
            aria-label="Tutup Panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body Scroll Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Section 1: Hero Identity */}
          <div className="bg-white rounded-3xl p-6 border border-slate-100/60 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
            {/* Background decoration shape */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-primary-navy" />

            <TeacherAvatar
              photoUrl={teacher.photo_url}
              name={teacher.full_name}
              size={96}
              className="border-4 border-slate-50 shadow-md mb-4"
            />

            <h3 className="text-base font-extrabold text-primary-navy leading-tight">{teacher.full_name}</h3>
            
            <div className="flex items-center gap-2 mt-2">
              <DivisionBadge division={teacher.division} />
              
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border
                ${isTeacherArchived
                  ? "bg-amber-50 text-amber-700 border-amber-100"
                  : isTeacherActive 
                    ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                    : "bg-rose-50 text-rose-700 border-rose-100"}`}
              >
                {isTeacherArchived ? "Arsip" : isTeacherActive ? "Aktif" : "Nonaktif"}
              </span>
            </div>

            <div className="mt-4.5 space-y-2 text-xs text-slate-500 w-full max-w-xs border-t border-slate-50 pt-4">
              <div className="flex items-center justify-center gap-2">
                <Mail className="w-4 h-4 text-gold-accent flex-shrink-0" />
                <span className="font-sans truncate text-slate-600 font-semibold">{teacher.email}</span>
              </div>
              {teacher.phone && (
                <div className="flex items-center justify-center gap-2">
                  <Phone className="w-4 h-4 text-gold-accent flex-shrink-0" />
                  <span className="font-sans text-slate-600 font-semibold">{teacher.phone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Biometric Status Section */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-3">
            <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
              <ShieldCheck className="w-4 h-4 text-primary-navy" /> Status Biometrik
            </h4>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">Biometrik Wajah:</span>
              {isFaceEnrolled ? (
                <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-lg font-bold flex items-center gap-1">
                  Terdaftar ✓ (128 descriptor)
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-rose-50 border border-rose-100 text-rose-700 rounded-lg font-bold">
                  Belum Terdaftar
                </span>
              )}
            </div>
          </div>

          {/* Today's Attendance Overview */}
          {attendance && (
            <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-4">
              <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
                <Clock className="w-4 h-4 text-primary-navy" /> Kehadiran Hari Ini
              </h4>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">Status Kehadiran:</span>
                <StatusBadge status={(attendance?.status || "belum_absen") as AttendanceStatus | "belum_absen"} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block mb-1">Jam Masuk</span>
                  <span className={`text-xs font-black font-sans ${hasCheckedIn ? "text-primary-navy" : "text-slate-300"}`}>
                    {attendance?.check_in_time ? `${attendance.check_in_time} WIB` : "—"}
                  </span>
                </div>
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block mb-1">Jam Keluar</span>
                  <span className={`text-xs font-black font-sans ${attendance?.check_out_time ? "text-primary-navy" : "text-slate-300"}`}>
                    {attendance?.check_out_time ? `${attendance.check_out_time} WIB` : "—"}
                  </span>
                </div>
              </div>

              {hasCheckedIn && (
                <div className="grid grid-cols-2 gap-3 pt-1 text-[11px] font-bold">
                  <div className="flex items-center gap-2 text-slate-600">
                    {attendance?.face_verified_in ? (
                      <CheckCircle className="w-4 h-4 text-green-success flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-danger flex-shrink-0" />
                    )}
                    <span>{attendance?.face_verified_in ? "Wajah Cocok" : "Gagal Deteksi"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    {attendance?.is_within_area ? (
                      <CheckCircle className="w-4 h-4 text-green-success flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-danger flex-shrink-0" />
                    )}
                    <span>{attendance?.is_within_area ? "Lokasi Valid" : "Luar Sekolah"}</span>
                  </div>
                </div>
              )}

              {attendance?.notes && (
                <div className="text-[11px] text-slate-500 italic bg-slate-50 p-3 rounded-xl border border-slate-100 font-sans">
                  <strong>Catatan Kehadiran:</strong> {attendance.notes}
                </div>
              )}

              {attendance?.modified_by_admin && (
                <div className="text-[9px] font-black text-gold-accent uppercase tracking-widest text-right flex items-center justify-end gap-1 font-sans">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Status Diubah oleh Admin</span>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Monthly Performance Score Card */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-4">
            <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
              <Trophy className="w-4 h-4 text-primary-navy" /> Skor Kinerja Bulan Ini
            </h4>

            {score ? (
              <div className="space-y-4">
                <div className="bg-gradient-to-br from-primary-navy/5 to-primary-navy/10 rounded-2xl p-4 border border-primary-navy/10 text-center">
                  <div className="text-4xl font-black text-primary-navy font-sans leading-none">{score.score}</div>
                  <div className="text-xs font-black text-primary-navy mt-1.5 uppercase tracking-wider">{score.predicate}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] font-semibold text-slate-500 border-t border-slate-100/50 pt-2.5 font-sans">
                    <div>Laju Hadir: <span className="font-bold text-slate-700 font-sans">{score.attendance_percentage}%</span></div>
                    <div>Ketepatan: <span className="font-bold text-slate-700 font-sans">{score.punctuality_percentage}%</span></div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5 text-center font-sans">
                  <div className="bg-emerald-50/70 rounded-xl p-2 border border-emerald-100">
                    <span className="text-[10px] text-emerald-700 font-bold block">{score.total_tepat_waktu}</span>
                    <span className="text-[8px] text-emerald-500 font-bold block mt-0.5">Tepat</span>
                  </div>
                  <div className="bg-amber-50/70 rounded-xl p-2 border border-amber-100">
                    <span className="text-[10px] text-amber-700 font-bold block">{score.total_terlambat}</span>
                    <span className="text-[8px] text-amber-500 font-bold block mt-0.5">Late</span>
                  </div>
                  <div className="bg-blue-50/70 rounded-xl p-2 border border-blue-100">
                    <span className="text-[10px] text-blue-700 font-bold block">{score.total_izin}</span>
                    <span className="text-[8px] text-blue-500 font-bold block mt-0.5">Izin</span>
                  </div>
                  <div className="bg-orange-50/70 rounded-xl p-2 border border-orange-100">
                    <span className="text-[10px] text-orange-700 font-bold block">{score.total_sakit}</span>
                    <span className="text-[8px] text-orange-500 font-bold block mt-0.5">Sakit</span>
                  </div>
                  <div className="bg-rose-50/70 rounded-xl p-2 border border-rose-100">
                    <span className="text-[10px] text-rose-700 font-bold block">{score.total_tidak_hadir}</span>
                    <span className="text-[8px] text-rose-500 font-bold block mt-0.5">Alpa</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 border border-dashed border-slate-100 rounded-2xl">
                <Sparkles className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-medium">Belum ada perhitungan skor kinerja untuk bulan ini.</p>
              </div>
            )}
          </div>

          {/* Section: Status Khusus / Cuti / Tugas */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-2">
              <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary-navy" /> Status Khusus / Cuti
              </h4>
              {isAdminManagement && (
                <button
                  onClick={() => setShowSpecialStatusForm(!showSpecialStatusForm)}
                  className="py-1 px-2.5 bg-primary-navy text-white text-[9px] font-bold rounded-lg hover:bg-opacity-90 transition-all flex items-center gap-1 active:scale-95 cursor-pointer font-sans"
                >
                  {showSpecialStatusForm ? "Batal" : "Atur Status"}
                </button>
              )}
            </div>

            {showSpecialStatusForm && (
              <form onSubmit={handleSaveSpecialStatus} className="bg-slate-50 rounded-2xl p-4 border border-slate-155 space-y-3 font-sans text-xs">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Atur Status Khusus Baru
                </div>

                {statusMessage && (
                  <div className={`p-2.5 rounded-lg border font-bold text-[10px] ${
                    statusMessage.type === "success" ? "bg-green-50 border-green-150 text-green-700" : "bg-rose-50 border-rose-150 text-rose-700"
                  }`}>
                    {statusMessage.text}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Mulai</label>
                    <input
                      type="date"
                      value={statusDateStart}
                      onChange={(e) => setStatusDateStart(e.target.value)}
                      className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Selesai</label>
                    <input
                      type="date"
                      value={statusDateEnd}
                      onChange={(e) => setStatusDateEnd(e.target.value)}
                      className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Jenis Status</label>
                  <select
                    value={statusType}
                    onChange={(e) => handleStatusTypeChange(e.target.value)}
                    className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                  >
                    <option value="cuti_disetujui">Cuti Disetujui</option>
                    <option value="tugas_sekolah">Tugas Sekolah</option>
                    <option value="pelatihan">Pelatihan / Diklat</option>
                    <option value="rapat_gabungan">Rapat Gabungan</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Judul / Keterangan</label>
                  <input
                    type="text"
                    value={statusTitle}
                    onChange={(e) => setStatusTitle(e.target.value)}
                    placeholder="Contoh: Diklat Guru Penggerak"
                    className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Dampak Skor</label>
                  <select
                    value={statusScoreEffect}
                    onChange={(e) => setStatusScoreEffect(e.target.value)}
                    className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                  >
                    <option value="no_penalty">Tidak mengurangi skor (Bebas Denda)</option>
                    <option value="small_penalty">Mengurangi ringan (Izin/Sakit normal)</option>
                    <option value="normal_penalty">Mengikuti aturan normal (Alpa jika absen)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Catatan Tambahan</label>
                  <textarea
                    value={statusNotes}
                    onChange={(e) => setStatusNotes(e.target.value)}
                    placeholder="Catatan opsional..."
                    rows={2}
                    className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingStatus}
                  className="w-full py-2 bg-primary-navy text-white text-xs font-bold rounded-lg hover:bg-opacity-95 transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {submittingStatus ? <Loader2 className="w-3 animate-spin text-white" /> : "Simpan Status Khusus"}
                </button>
              </form>
            )}

            {loadingStatuses ? (
              <div className="py-4 text-center text-slate-400 text-xs">
                <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />
                <span>Memuat status...</span>
              </div>
            ) : specialStatusesList.length === 0 ? (
              <p className="text-center py-2 text-[10px] text-slate-400 font-medium font-sans">
                Tidak ada status khusus yang aktif saat ini.
              </p>
            ) : (
              <div className="space-y-2.5 font-sans">
                {specialStatusesList.map((st: any) => (
                  <div key={st.id} className="bg-slate-50/70 p-3 rounded-xl border border-slate-100/50 flex flex-col gap-1 text-[11px] relative">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-slate-800">{st.title}</span>
                      <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase ${
                        st.status_type === 'cuti_disetujui' ? 'bg-emerald-50 text-emerald-700' :
                        st.status_type === 'tugas_sekolah' ? 'bg-blue-50 text-blue-700' :
                        st.status_type === 'pelatihan' ? 'bg-violet-50 text-violet-700' :
                        st.status_type === 'rapat_gabungan' ? 'bg-purple-50 text-purple-700' :
                        'bg-amber-50 text-amber-700'
                      }`}>
                        {st.status_type.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      Tanggal: <span className="font-bold">{formatDateLabel(st.date_start)} - {formatDateLabel(st.date_end)}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      Dampak Skor: <span className="font-bold text-slate-700">
                        {st.score_effect === 'no_penalty' ? 'Bebas Denda ✓' :
                         st.score_effect === 'small_penalty' ? 'Potongan Ringan' : 'Aturan Normal'}
                      </span>
                    </div>
                    {st.notes && (
                      <div className="text-[10px] text-slate-400 italic mt-0.5 border-t border-slate-100 pt-1">
                        Catatan: {st.notes}
                      </div>
                    )}
                    {isAdminManagement && (
                      <button
                        onClick={() => handleDeleteSpecialStatus(st.id)}
                        className="absolute right-3 bottom-3 p-1 text-slate-400 hover:text-red-danger transition-colors cursor-pointer"
                        title="Hapus Status"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section: Riwayat Kredit Skor Kehadiran */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-4">
            <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
              <Trophy className="w-4 h-4 text-primary-navy" /> Riwayat Kredit Skor Kehadiran
            </h4>
            <p className="text-[10px] text-slate-400 font-semibold font-sans mt-0.5">
              Perkembangan skor kehadiran guru setiap bulan.
            </p>

            {scoreLoading ? (
              <div className="py-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-primary-navy mx-auto mb-1" />
                <p className="text-xs text-slate-400 font-medium">Memuat riwayat skor...</p>
              </div>
            ) : scoreError ? (
              <div className="text-center py-6 text-xs font-bold text-rose-500 font-sans">
                Gagal memuat riwayat kredit skor.
              </div>
            ) : scoreHistory.length === 0 ? (
              <div className="space-y-4">
                <div className="text-center py-6 border border-dashed border-slate-200 rounded-2xl p-4 bg-white">
                  <p className="text-[10px] text-slate-400 font-semibold mb-3">
                    Belum ada riwayat kredit skor untuk guru ini.
                  </p>
                  <button
                    onClick={() => handleGenerateScore(selectedMonth, selectedYear)}
                    disabled={generatingScore}
                    className="mx-auto py-1.5 px-3 bg-primary-navy text-white text-[10px] font-bold rounded-lg flex items-center justify-center gap-1 hover:bg-primary-navy/95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {generatingScore ? <Loader2 className="w-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-gold-accent" />}
                    <span>Generate Skor Bulanan</span>
                  </button>
                </div>

                {/* Score Generator Controls */}
                <div className="bg-slate-50/50 border border-slate-100 rounded-2xl p-3.5 space-y-2.5">
                  <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    Generasi Skor Guru
                  </div>
                  
                  <div className="flex flex-wrap gap-2 items-end font-sans">
                    <div className="flex-1 min-w-[80px]">
                      <select 
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 focus:outline-none focus:border-primary-navy"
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

                    <div className="flex-1 min-w-[60px]">
                      <select 
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                        className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 focus:outline-none focus:border-primary-navy"
                      >
                        {Array.from({ length: 5 }, (_, i) => 2024 + i).map((yr) => (
                          <option key={yr} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={() => handleGenerateScore(selectedMonth, selectedYear)}
                      disabled={generatingScore}
                      className="py-1.5 px-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-[10px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {generatingScore ? (
                        <>
                          <Loader2 className="w-3 animate-spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <span>Generate Skor Guru Ini</span>
                      )}
                    </button>
                  </div>

                  {generationMessage && (
                    <div 
                      className={`text-[9px] font-bold px-2.5 py-1.5 rounded-lg border ${
                        generationMessage.type === "success" 
                          ? "bg-emerald-50 border-emerald-100 text-emerald-700" 
                          : "bg-rose-50 border-rose-100 text-rose-700"
                      }`}
                    >
                      {generationMessage.text}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Current Month Score Card */}
                {latestScore && (
                  <div className="bg-gradient-to-br from-primary-navy/5 to-primary-navy/10 border border-primary-navy/10 rounded-2xl p-4 space-y-3 font-sans">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[9px] font-black text-primary-navy/60 uppercase tracking-widest">Bulan/Tahun</div>
                        <div className="text-xs font-extrabold text-primary-navy mt-0.5">
                          {getMonthName(latestScore.month)} {latestScore.year}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border ${getScoreBadgeStyles(latestScore.score, latestScore.predicate).bg}`}>
                        {latestScore.predicate || "-"}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-black text-primary-navy">
                        {latestScore.score !== undefined && latestScore.score !== null ? latestScore.score : "-"}
                      </span>
                      {latestScore.score !== undefined && latestScore.score !== null && (
                        <span className="text-slate-400 text-[10px] font-bold">/ 100</span>
                      )}
                    </div>

                    {/* Trend Indicator */}
                    <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[9px] font-bold border ${trendClass}`}>
                      <span>{trendText}</span>
                    </div>

                    <div className="pt-2 border-t border-primary-navy/5 text-[9px] text-slate-500 font-bold leading-relaxed">
                      Tepat Waktu: <span className="text-emerald-600 font-black">{latestScore.total_tepat_waktu !== undefined ? latestScore.total_tepat_waktu : 0}</span> •{" "}
                      Terlambat: <span className="text-amber-600 font-black">{latestScore.total_terlambat !== undefined ? latestScore.total_terlambat : 0}</span> •{" "}
                      Alpha: <span className="text-rose-600 font-black">{latestScore.total_tidak_hadir !== undefined ? latestScore.total_tidak_hadir : 0}</span> •{" "}
                      Izin: <span className="text-indigo-600 font-black">{latestScore.total_izin !== undefined ? latestScore.total_izin : 0}</span> •{" "}
                      Sakit: <span className="text-orange-600 font-black">{latestScore.total_sakit !== undefined ? latestScore.total_sakit : 0}</span>
                    </div>
                  </div>
                )}

                {/* Score Generator Controls */}
                <div className="bg-slate-50/50 border border-slate-100 rounded-2xl p-3.5 space-y-2.5">
                  <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    Generasi Skor Guru
                  </div>
                  
                  <div className="flex flex-wrap gap-2 items-end font-sans">
                    <div className="flex-1 min-w-[80px]">
                      <select 
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 focus:outline-none focus:border-primary-navy"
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

                    <div className="flex-1 min-w-[60px]">
                      <select 
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                        className="w-full py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 focus:outline-none focus:border-primary-navy"
                      >
                        {Array.from({ length: 5 }, (_, i) => 2024 + i).map((yr) => (
                          <option key={yr} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={() => handleGenerateScore(selectedMonth, selectedYear)}
                      disabled={generatingScore}
                      className="py-1.5 px-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-[10px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {generatingScore ? (
                        <>
                          <Loader2 className="w-3 animate-spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <span>Generate Skor Guru Ini</span>
                      )}
                    </button>
                  </div>

                  {generationMessage && (
                    <div 
                      className={`text-[9px] font-bold px-2.5 py-1.5 rounded-lg border ${
                        generationMessage.type === "success" 
                          ? "bg-emerald-50 border-emerald-100 text-emerald-700" 
                          : "bg-rose-50 border-rose-100 text-rose-700"
                      }`}
                    >
                      {generationMessage.text}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    Daftar Riwayat Skor
                  </div>
                  
                  {/* Desktop table layout */}
                  <div className="hidden md:block w-full overflow-x-auto border border-slate-100 rounded-2xl bg-white">
                    <table className="w-full text-left border-collapse text-[10px] font-sans">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[8px]">
                          <th className="py-2 px-2">Bulan</th>
                          <th className="py-2 px-1 text-center">Tahun</th>
                          <th className="py-2 px-1 text-center">Skor</th>
                          <th className="py-2 px-1.5">Predikat</th>
                          <th className="py-2 px-1 text-center">Tepat</th>
                          <th className="py-2 px-1 text-center">Telat</th>
                          <th className="py-2 px-1 text-center">Alpha</th>
                          <th className="py-2 px-1 text-center">Izin</th>
                          <th className="py-2 px-1 text-center">Sakit</th>
                          <th className="py-2 px-2 text-center">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {scoreHistory.map((s) => {
                          const badge = getScoreBadgeStyles(s.score, s.predicate);
                          const isExpanded = expandedScoreId === s.id;
                          return (
                            <React.Fragment key={s.id}>
                              <tr 
                                onClick={() => setExpandedScoreId(isExpanded ? null : s.id)}
                                className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                              >
                                <td className="py-2 px-2 font-bold text-slate-700">{getMonthName(s.month)}</td>
                                <td className="py-2 px-1 text-center text-slate-500">{s.year}</td>
                                <td className="py-2 px-1 text-center font-bold text-primary-navy">
                                  {s.score !== undefined && s.score !== null ? s.score : "-"}
                                </td>
                                <td className="py-2 px-1.5">
                                  <span className={`px-1 py-0.5 rounded text-[8px] font-extrabold ${badge.bg}`}>
                                    {badge.text}
                                  </span>
                                </td>
                                <td className="py-2 px-1 text-center font-bold text-emerald-600">{s.total_tepat_waktu !== undefined ? s.total_tepat_waktu : 0}</td>
                                <td className="py-2 px-1 text-center font-bold text-amber-600">{s.total_terlambat !== undefined ? s.total_terlambat : 0}</td>
                                <td className="py-2 px-1 text-center font-bold text-rose-600">{s.total_tidak_hadir !== undefined ? s.total_tidak_hadir : 0}</td>
                                <td className="py-2 px-1 text-center font-bold text-indigo-600">{s.total_izin !== undefined ? s.total_izin : 0}</td>
                                <td className="py-2 px-1 text-center font-bold text-orange-600">{s.total_sakit !== undefined ? s.total_sakit : 0}</td>
                                <td className="py-2 px-2 text-center">
                                  <button className="text-slate-400 hover:text-slate-600 transition-colors">
                                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                  </button>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan={10} className="p-0 bg-slate-50/40">
                                    <div className="p-3 border-t border-slate-100 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[9px] font-semibold text-slate-500 font-sans">
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Total Hari Kerja:</span>
                                        <span className="font-bold text-slate-700">{s.total_work_days} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Tepat Waktu:</span>
                                        <span className="font-bold text-emerald-600">{s.total_tepat_waktu} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Terlambat:</span>
                                        <span className="font-bold text-amber-600">{s.total_terlambat} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Alpha:</span>
                                        <span className="font-bold text-rose-600">{s.total_tidak_hadir} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Izin:</span>
                                        <span className="font-bold text-indigo-600">{s.total_izin} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Sakit:</span>
                                        <span className="font-bold text-orange-600">{s.total_sakit} hari</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5 col-span-2">
                                        <span>Check-out Kosong:</span>
                                        <span className="font-bold text-slate-700">{s.total_check_out_missing} kali</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Attendance Percentage:</span>
                                        <span className="font-bold text-slate-700">{s.attendance_percentage}%</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Punctuality Percentage:</span>
                                        <span className="font-bold text-slate-700">{s.punctuality_percentage}%</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Final Score:</span>
                                        <span className="font-bold text-primary-navy">{s.score !== undefined && s.score !== null ? s.score : "-"}</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                        <span>Predicate:</span>
                                        <span className="font-bold text-primary-navy">{s.predicate || "-"}</span>
                                      </div>
                                      <div className="flex justify-between border-b border-slate-200/40 pb-0.5 col-span-2">
                                        <span>Generated At:</span>
                                        <span className="font-bold text-slate-650">{formatDateTime(s.generated_at)}</span>
                                      </div>
                                      <div className="flex justify-between col-span-2">
                                        <span>Updated At:</span>
                                        <span className="font-bold text-slate-650">{formatDateTime(s.updated_at)}</span>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile cards layout */}
                  <div className="block md:hidden space-y-2">
                    {scoreHistory.map((s) => {
                      const badge = getScoreBadgeStyles(s.score, s.predicate);
                      const isExpanded = expandedScoreId === s.id;
                      return (
                        <div 
                          key={s.id} 
                          className="bg-white border border-slate-100 rounded-xl overflow-hidden"
                        >
                          <div 
                            onClick={() => setExpandedScoreId(isExpanded ? null : s.id)}
                            className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 transition-colors"
                          >
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">
                                {getMonthName(s.month)} {s.year}
                              </div>
                              <div className="text-[9px] text-slate-450 font-semibold mt-0.5">
                                Predikat: <span className="font-bold text-slate-600">{s.predicate || "-"}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${badge.bg}`}>
                                {s.score !== undefined && s.score !== null ? s.score : "-"}
                              </span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-450" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-455" />}
                            </div>
                          </div>
                          
                          {isExpanded && (
                            <div className="px-3 pb-3 border-t border-slate-50 bg-slate-50/30">
                              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[9px] font-semibold text-slate-500 font-sans">
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Total Hari Kerja:</span>
                                  <span className="font-bold text-slate-700">{s.total_work_days} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Tepat Waktu:</span>
                                  <span className="font-bold text-emerald-600">{s.total_tepat_waktu} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Terlambat:</span>
                                  <span className="font-bold text-amber-600">{s.total_terlambat} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Alpha:</span>
                                  <span className="font-bold text-rose-600">{s.total_tidak_hadir} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Izin:</span>
                                  <span className="font-bold text-indigo-600">{s.total_izin} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Sakit:</span>
                                  <span className="font-bold text-orange-600">{s.total_sakit} hari</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5 col-span-2">
                                  <span>Check-out Kosong:</span>
                                  <span className="font-bold text-slate-700">{s.total_check_out_missing} kali</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Attendance Percentage:</span>
                                  <span className="font-bold text-slate-700">{s.attendance_percentage}%</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Punctuality Percentage:</span>
                                  <span className="font-bold text-slate-700">{s.punctuality_percentage}%</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Final Score:</span>
                                  <span className="font-bold text-primary-navy">{s.score !== undefined && s.score !== null ? s.score : "-"}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5">
                                  <span>Predicate:</span>
                                  <span className="font-bold text-primary-navy">{s.predicate || "-"}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-200/40 pb-0.5 col-span-2">
                                  <span>Generated At:</span>
                                  <span className="font-bold text-slate-600">{formatDateTime(s.generated_at)}</span>
                                </div>
                                <div className="flex justify-between col-span-2">
                                  <span>Updated At:</span>
                                  <span className="font-bold text-slate-600">{formatDateTime(s.updated_at)}</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Date Meta Info */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-3">
            <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
              <Calendar className="w-4 h-4 text-primary-navy" /> Informasi Akun
            </h4>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-450 font-medium">Terdaftar pada:</span>
                <span className="font-bold text-slate-700 font-sans">{formatDateTime(teacher.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-450 font-medium">Pembaruan terakhir:</span>
                <span className="font-bold text-slate-700 font-sans">{formatDateTime(teacher.updated_at)}</span>
              </div>
              {isTeacherArchived && teacher.deleted_at && (
                <div className="flex justify-between border-t border-red-50 pt-2 text-red-600 font-bold">
                  <span>Diarspikan pada:</span>
                  <span className="font-sans">{formatDateTime(teacher.deleted_at)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Dynamic Mini History Log (Last 7 working days) */}
          <div className="bg-white rounded-3xl p-5 border border-slate-100/60 shadow-sm space-y-3">
            <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-2">
              <Calendar className="w-4 h-4 text-primary-navy" /> Riwayat Kehadiran (7 Hari Terakhir)
            </h4>

            {loadingHistory ? (
              <div className="py-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-primary-navy mx-auto" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-center py-6 text-xs text-slate-400 font-medium font-sans">Belum ada riwayat tercatat bulan ini.</p>
            ) : (
              <div className="space-y-2.5">
                {history.map(h => (
                  <div key={h.id} className="flex items-center justify-between text-xs py-1 border-b border-slate-50/60 last:border-0 font-sans">
                    <div className="font-bold text-slate-700">{formatDateLabel(h.date)}</div>
                    
                    <div className="flex items-center gap-3">
                      {h.check_in_time && (
                        <span className="text-[10px] text-slate-400 font-bold">
                          {h.check_in_time} - {h.check_out_time || "—"}
                        </span>
                      )}
                      <StatusBadge status={h.status as AttendanceStatus} className="!text-[8px] !px-1.5" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Floating Action Area */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-5 flex flex-col gap-3 flex-shrink-0 shadow-lg">
          {isAdminManagement ? (
            <>
              {/* Row 1: Edit & Re-enroll face */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => onEditTeacher && onEditTeacher(teacher)}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-[#0B2A5B] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Guru</span>
                </button>
                <button
                  onClick={() => onReEnrollFace && onReEnrollFace(teacher)}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-[#0B2A5B] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Daftar Wajah</span>
                </button>
              </div>

              {/* Row 2: Activate/Deactivate & Archive/Restore */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => onToggleActive && onToggleActive(teacher)}
                  className={`py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                    isTeacherActive
                      ? "bg-amber-50/70 border-amber-250 text-amber-700 hover:bg-amber-100"
                      : "bg-emerald-50/70 border-emerald-250 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  {isTeacherActive ? (
                    <>
                      <ToggleRight className="w-4 h-4" />
                      <span>Nonaktifkan</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-4 h-4" />
                      <span>Aktifkan</span>
                    </>
                  )}
                </button>

                {isTeacherArchived ? (
                  <button
                    onClick={() => onRestoreTeacher && onRestoreTeacher(teacher)}
                    className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Pulihkan Guru</span>
                  </button>
                ) : (
                  <button
                    onClick={() => onArchiveTeacher && onArchiveTeacher(teacher)}
                    className="py-2.5 bg-amber-600 hover:bg-amber-750 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arsipkan Guru</span>
                  </button>
                )}
              </div>

              {/* Row 3: Permanent Delete (danger) */}
              <button
                onClick={() => onDeletePermanent && onDeletePermanent(teacher)}
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md mt-1"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Permanen</span>
              </button>
            </>
          ) : (
            onEditAttendance && (
              <button
                onClick={onEditAttendance}
                className="w-full py-3 bg-primary-navy text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-md hover:bg-primary-navy/95 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Edit3 className="w-4 h-4 text-gold-accent" />
                <span>Ubah Status Absensi Hari Ini</span>
              </button>
            )
          )}
        </div>
      </aside>
    </>
  );
}
