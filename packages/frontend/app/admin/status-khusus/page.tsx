"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../../services/api";
import { useAuth } from "../../../context/authContext";
import { SchoolLogo } from "../../../components/SchoolLogo";
import {
  Calendar, Plus, Edit3, Trash2, Users, Check, X, Loader2, ArrowLeft, Info, Settings,
  AlertCircle, ShieldAlert, Shield, ClipboardList, BarChart, LogOut, Clock, FileText,
  UserCheck
} from "lucide-react";
import { UserProfile } from "../../../types";

type TabType = "special_statuses" | "holidays";

export default function StatusKhususPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const now = new Date();

  // Active Tab
  const [activeTab, setActiveTab] = useState<TabType>("special_statuses");

  // Filter States
  const [filterMonth, setFilterMonth] = useState<string>(
    String(now.getMonth() + 1).padStart(2, "0")
  );
  const [filterYear, setFilterYear] = useState<number>(now.getFullYear());
  const [filterType, setFilterType] = useState<string>("all");
  const [filterTeacher, setFilterTeacher] = useState<string>("all");

  // Data States
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [specialStatuses, setSpecialStatuses] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Special Status Form States
  const [showStatusModal, setShowStatusModal] = useState<boolean>(false);
  const [editingStatusId, setEditingStatusId] = useState<string | null>(null);
  const [statusUid, setStatusUid] = useState<string>("");
  const [statusDateStart, setStatusDateStart] = useState<string>("");
  const [statusDateEnd, setStatusDateEnd] = useState<string>("");
  const [statusType, setStatusType] = useState<string>("cuti_disetujui");
  const [statusTitle, setStatusTitle] = useState<string>("");
  const [statusScoreEffect, setStatusScoreEffect] = useState<string>("no_penalty");
  const [statusNotes, setStatusNotes] = useState<string>("");
  const [savingStatus, setSavingStatus] = useState<boolean>(false);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>("");
  const [isTeacherDropdownOpen, setIsTeacherDropdownOpen] = useState<boolean>(false);

  // Holiday Form States
  const [showHolidayModal, setShowHolidayModal] = useState<boolean>(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [holidayDate, setHolidayDate] = useState<string>("");
  const [holidayTitle, setHolidayTitle] = useState<string>("");
  const [holidayType, setHolidayType] = useState<string>("school_holiday");
  const [holidayAppliesTo, setHolidayAppliesTo] = useState<string>("all");
  const [holidayIsWorkday, setHolidayIsWorkday] = useState<number>(0);
  const [holidayNotes, setHolidayNotes] = useState<string>("");
  const [savingHoliday, setSavingHoliday] = useState<boolean>(false);

  // Modal confirmations
  const [confirmDelete, setConfirmDelete] = useState<{
    show: boolean;
    id: string;
    type: "status" | "holiday";
    title: string;
  } | null>(null);

  // Load teachers
  const loadTeachers = async () => {
    try {
      const list = await api.getTeachers(false);
      setTeachers(list || []);
      if (list && list.length > 0 && !statusUid) {
        setStatusUid(list[0].uid);
        setTeacherSearchQuery(`${list[0].full_name} (${list[0].division_label || list[0].division?.toUpperCase()})`);
      }
    } catch (err) {
      console.error("Gagal memuat daftar guru:", err);
    }
  };

  // Load special statuses and holidays
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "special_statuses") {
        const uidParam = filterTeacher === "all" ? undefined : filterTeacher;
        const list = await api.getSpecialStatuses(uidParam, filterMonth, filterYear);
        setSpecialStatuses(list || []);
      } else {
        const list = await api.getCalendar(filterMonth, filterYear);
        setHolidays(list || []);
      }
    } catch (err) {
      console.error("Gagal memuat data:", err);
    } finally {
      setLoading(false);
    }
  }, [activeTab, filterMonth, filterYear, filterTeacher]);

  useEffect(() => {
    loadTeachers();
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Special Status Type Select (automatic score effect mapping)
  const handleStatusTypeChange = (type: string) => {
    setStatusType(type);
    if (["izin", "sakit"].includes(type)) {
      setStatusScoreEffect("small_penalty");
    } else {
      setStatusScoreEffect("no_penalty");
    }
  };

  // Create or Update Special Status
  const handleSubmitStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusUid || !statusDateStart || !statusDateEnd || !statusTitle) {
      alert("Mohon lengkapi semua parameter wajib.");
      return;
    }

    setSavingStatus(true);
    const data = {
      uid: statusUid,
      date_start: statusDateStart,
      date_end: statusDateEnd,
      status_type: statusType,
      title: statusTitle,
      score_effect: statusScoreEffect,
      notes: statusNotes || undefined
    };

    try {
      if (editingStatusId) {
        await api.updateSpecialStatus(editingStatusId, data);
        alert("Status khusus berhasil diperbarui.");
      } else {
        await api.createSpecialStatus(data);
        alert("Status khusus berhasil ditambahkan.");
      }
      setShowStatusModal(false);
      loadData();
    } catch (err: any) {
      alert("Gagal menyimpan status khusus: " + (err.message || err));
    } finally {
      setSavingStatus(false);
    }
  };

  // Create or Update Holiday
  const handleSubmitHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDate || !holidayTitle) {
      alert("Tanggal dan Judul Libur wajib diisi.");
      return;
    }

    setSavingHoliday(true);
    const data = {
      date: holidayDate,
      title: holidayTitle,
      type: holidayType,
      applies_to: holidayAppliesTo,
      is_workday: holidayIsWorkday,
      notes: holidayNotes || undefined
    };

    try {
      if (editingHolidayId) {
        await api.updateCalendar(editingHolidayId, data);
        alert("Hari libur berhasil diperbarui.");
      } else {
        await api.createCalendar(data);
        alert("Hari libur berhasil disimpan.");
      }
      setShowHolidayModal(false);
      loadData();
    } catch (err: any) {
      alert("Gagal menyimpan hari libur: " + (err.message || err));
    } finally {
      setSavingHoliday(false);
    }
  };

  // Open Edit Modals
  const openEditStatus = (st: any) => {
    setEditingStatusId(st.id);
    setStatusUid(st.uid);
    setStatusDateStart(st.date_start);
    setStatusDateEnd(st.date_end);
    setStatusType(st.status_type);
    setStatusTitle(st.title);
    setStatusScoreEffect(st.score_effect);
    setStatusNotes(st.notes || "");
    
    const matched = teachers.find(t => t.uid === st.uid);
    if (matched) {
      setTeacherSearchQuery(`${matched.full_name} (${matched.division_label || matched.division?.toUpperCase()})`);
    } else {
      setTeacherSearchQuery(st.full_name || "");
    }
    
    setShowStatusModal(true);
  };

  const openEditHoliday = (h: any) => {
    setEditingHolidayId(h.id);
    setHolidayDate(h.date);
    setHolidayTitle(h.title);
    setHolidayType(h.type);
    setHolidayAppliesTo(h.applies_to);
    setHolidayIsWorkday(h.is_workday);
    setHolidayNotes(h.notes || "");
    setShowHolidayModal(true);
  };

  // Execute deletes
  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === "status") {
        await api.deleteSpecialStatus(confirmDelete.id);
        alert("Status khusus berhasil dihapus.");
      } else {
        await api.deleteCalendar(confirmDelete.id);
        alert("Hari libur berhasil dihapus.");
      }
      setConfirmDelete(null);
      loadData();
    } catch (err: any) {
      alert("Gagal menghapus data: " + (err.message || err));
    }
  };

  const askLogout = async () => {
    if (confirm("Apakah Anda yakin ingin keluar?")) {
      try {
        await logout();
      } catch (e) {
        // ignore
      }
    }
  };

  const getStatusTypeLabel = (type: string) => {
    switch (type) {
      case "cuti_disetujui": return "Cuti Disetujui";
      case "tugas_sekolah": return "Tugas Sekolah";
      case "pelatihan": return "Pelatihan / Utusan";
      case "rapat_gabungan": return "Rapat Gabungan";
      case "izin": return "Izin";
      case "sakit": return "Sakit";
      default: return type.replace("_", " ");
    }
  };

  const getHolidayTypeLabel = (type: string) => {
    switch (type) {
      case "school_holiday": return "Libur Sekolah";
      case "national_holiday": return "Libur Nasional";
      case "semester_break": return "Libur Semester";
      case "collective_leave": return "Cuti Bersama";
      case "special_event": return "Kegiatan Khusus";
      case "workday_override": return "Hari Kerja Khusus";
      default: return type.replace("_", " ");
    }
  };

  // Filtering list locally if needed
  const filteredSpecialStatuses = specialStatuses.filter(st => {
    if (filterType !== "all" && st.status_type !== filterType) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans antialiased selection:bg-gold-accent/20">
      {/* ════════════ NAVBAR ════════════ */}
      <header className="w-full max-w-7xl mx-auto bg-primary-navy text-white px-5 py-3.5 flex items-center justify-between shadow-lg sticky top-0 z-40 rounded-b-3xl">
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
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <ClipboardList className="w-3.5 h-3.5 text-white/60" /> Dashboard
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
              className="bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-white shadow-sm transition-all duration-200">
              <Shield className="w-3.5 h-3.5 text-gold-accent" /> Cuti & Tugas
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
        
        {/* Title bar and triggers */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">
              Cuti, Penugasan & Kalender Libur
            </h2>
            <p className="text-xs text-slate-400 font-semibold font-sans mt-0.5">
              Atur status khusus guru (cuti, penugasan, diklat) dan hari libur sekolah.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab === "special_statuses" ? (
              <button
                onClick={() => {
                  setEditingStatusId(null);
                  setStatusDateStart("");
                  setStatusDateEnd("");
                  setStatusTitle("");
                  setStatusNotes("");
                  if (teachers.length > 0) {
                    setStatusUid(teachers[0].uid);
                    setTeacherSearchQuery(`${teachers[0].full_name} (${teachers[0].division_label || teachers[0].division?.toUpperCase()})`);
                  } else {
                    setStatusUid("");
                    setTeacherSearchQuery("");
                  }
                  setShowStatusModal(true);
                }}
                className="flex items-center gap-1.5 py-2.5 px-4 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-md cursor-pointer hover:bg-primary-navy/90 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4 text-gold-accent" />
                <span>Tambah Cuti / Tugas</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setEditingHolidayId(null);
                  setHolidayDate("");
                  setHolidayTitle("");
                  setHolidayNotes("");
                  setShowHolidayModal(true);
                }}
                className="flex items-center gap-1.5 py-2.5 px-4 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-md cursor-pointer hover:bg-primary-navy/90 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4 text-gold-accent" />
                <span>Tambah Hari Libur</span>
              </button>
            )}
          </div>
        </div>

        {/* TABS SWITCH */}
        <div className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab("special_statuses")}
            className={`flex items-center gap-2 py-3 px-6 text-xs font-bold transition-all border-b-2 ${
              activeTab === "special_statuses"
                ? "border-gold-accent text-primary-navy font-extrabold"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Cuti & Penugasan Guru</span>
          </button>
          <button
            onClick={() => setActiveTab("holidays")}
            className={`flex items-center gap-2 py-3 px-6 text-xs font-bold transition-all border-b-2 ${
              activeTab === "holidays"
                ? "border-gold-accent text-primary-navy font-extrabold"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Kalender Hari Libur</span>
          </button>
        </div>

        {/* FILTERS PANEL */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Calendar className="w-4 h-4 text-gold-accent flex-shrink-0" />
            <select
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => {
                const val = String(i + 1).padStart(2, "0");
                return (
                  <option key={val} value={val}>
                    {new Date(2026, i).toLocaleString("id-ID", { month: "long" })}
                  </option>
                );
              })}
            </select>
            <select
              value={filterYear}
              onChange={e => setFilterYear(parseInt(e.target.value))}
              className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer ml-1"
            >
              {[2025, 2026, 2027].map(yr => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          </div>

          {activeTab === "special_statuses" && (
            <>
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Users className="w-4 h-4 text-gold-accent flex-shrink-0" />
                <select
                  value={filterTeacher}
                  onChange={e => setFilterTeacher(e.target.value)}
                  className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer max-w-[200px]"
                >
                  <option value="all">Semua Guru</option>
                  {teachers.map(t => (
                    <option key={t.uid} value={t.uid}>{t.full_name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Settings className="w-4 h-4 text-gold-accent flex-shrink-0" />
                <select
                  value={filterType}
                  onChange={e => setFilterType(e.target.value)}
                  className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer"
                >
                  <option value="all">Semua Status</option>
                  <option value="cuti_disetujui">Cuti Disetujui</option>
                  <option value="tugas_sekolah">Tugas Sekolah</option>
                  <option value="pelatihan">Pelatihan</option>
                  <option value="rapat_gabungan">Rapat Gabungan</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                </select>
              </div>
            </>
          )}
        </div>

        {/* LIST / CONTENT */}
        {loading ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-primary-navy animate-spin" />
            <p className="text-xs text-slate-400 font-bold">Memuat data...</p>
          </div>
        ) : activeTab === "special_statuses" ? (
          filteredSpecialStatuses.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3 text-center">
              <ShieldAlert className="w-12 h-12 text-slate-200" />
              <h4 className="text-sm font-extrabold text-slate-700">Belum Ada Status Khusus</h4>
              <p className="text-xs text-slate-400 max-w-sm">
                Tidak ditemukan status cuti atau tugas khusus pada bulan/tahun ini.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {filteredSpecialStatuses.map((st) => (
                <div key={st.id} className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1.5 bg-gold-accent" />
                  
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border ${
                          st.status_type === 'cuti_disetujui' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                          st.status_type === 'tugas_sekolah' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                          st.status_type === 'pelatihan' ? 'bg-violet-50 text-violet-700 border-violet-100' :
                          st.status_type === 'rapat_gabungan' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                          'bg-amber-50 text-amber-700 border-amber-100'
                        }`}>
                          {getStatusTypeLabel(st.status_type)}
                        </span>
                        <h3 className="text-base font-extrabold text-primary-navy mt-1.5 tracking-tight">
                          {st.full_name}
                        </h3>
                        <p className="text-[10px] text-slate-450 uppercase font-black tracking-wider leading-none mt-0.5">
                          Divisi: {st.division_label || st.division?.toUpperCase()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditStatus(st)}
                          className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-xl transition-all cursor-pointer border border-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete({ show: true, id: st.id, type: "status", title: `Status khusus ${st.title} untuk ${st.full_name}` })}
                          className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 rounded-xl transition-all cursor-pointer border border-rose-100"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-500 font-semibold pt-1 border-t border-slate-100/60">
                      <div>
                        Judul Kegiatan: <span className="text-slate-800 font-bold">{st.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Tanggal: {st.date_start} s/d {st.date_end}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Dampak Skor:{" "}
                          <span className={`font-extrabold uppercase ${st.score_effect === 'no_penalty' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {st.score_effect === 'no_penalty' ? 'Bebas Denda ✓' : 'Potongan Ringan'}
                          </span>
                        </span>
                      </div>
                    </div>

                    {st.notes && (
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs text-slate-500 font-medium italic mt-2">
                        {st.notes}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : holidays.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3 text-center">
            <Calendar className="w-12 h-12 text-slate-200" />
            <h4 className="text-sm font-extrabold text-slate-700">Belum Ada Hari Libur</h4>
            <p className="text-xs text-slate-400 max-w-sm">
              Tidak ditemukan konfigurasi hari libur pada bulan/tahun ini.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {holidays.map((h) => (
              <div key={h.id} className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gold-accent" />

                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border border-slate-200">
                        {getHolidayTypeLabel(h.type)}
                      </span>
                      <h3 className="text-base font-extrabold text-primary-navy mt-1.5 tracking-tight">
                        {h.title}
                      </h3>
                      <p className="text-[10px] text-slate-450 uppercase font-black tracking-wider leading-none mt-0.5">
                        Berlaku: {h.applies_to === "all" ? "Semua Divisi" : `Divisi ${h.applies_to.toUpperCase()}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditHoliday(h)}
                        className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-xl transition-all cursor-pointer border border-slate-100"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete({ show: true, id: h.id, type: "holiday", title: `Hari libur ${h.title} (${h.date})` })}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 rounded-xl transition-all cursor-pointer border border-rose-100"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-500 font-semibold pt-1 border-t border-slate-100/60">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Tanggal: <span className="font-bold text-slate-700">{h.date}</span></span>
                    </div>
                    <div>
                      Status:{" "}
                      <span className={`font-extrabold uppercase ${h.is_workday === 0 ? 'text-indigo-600' : 'text-amber-600'}`}>
                        {h.is_workday === 0 ? 'Hari Libur (Bebas Absen)' : 'Hari Kerja Khusus'}
                      </span>
                    </div>
                  </div>

                  {h.notes && (
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs text-slate-500 font-medium italic mt-2">
                      {h.notes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ════════════ CONFIRM DELETE MODAL ════════════ */}
      {confirmDelete?.show && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-[scaleIn_0.2s_ease-out]">
            <h3 className="text-sm font-extrabold text-slate-800 mb-2">Konfirmasi Hapus</h3>
            <p className="text-xs text-slate-500 mb-6 font-semibold leading-relaxed">
              Apakah Anda yakin ingin menghapus {confirmDelete.title}?
              Tindakan ini akan memicu penghitungan ulang skor kehadiran guru yang terpengaruh.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl text-slate-500 hover:bg-slate-50 cursor-pointer">Batal</button>
              <button onClick={handleDeleteConfirm}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 text-white cursor-pointer shadow-md hover:bg-rose-700">
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ SPECIAL STATUS MODAL ════════════ */}
      {showStatusModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50 overflow-y-auto animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-level2 border-t-4 border-gold-accent my-8 animate-[scaleIn_0.2s_ease-out]">
            <div className="flex items-center justify-between border-b border-slate-100/80 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">
                {editingStatusId ? "Ubah Status Khusus" : "Tambah Status Khusus / Cuti"}
              </h3>
              <button onClick={() => setShowStatusModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer leading-none">✕</button>
            </div>

            <form onSubmit={handleSubmitStatus} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div className="space-y-1.5 relative">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pilih Guru</label>
                {editingStatusId ? (
                  <input
                    type="text"
                    value={teacherSearchQuery}
                    className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 cursor-not-allowed"
                    disabled
                  />
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Cari nama guru..."
                      value={teacherSearchQuery}
                      onChange={e => {
                        setTeacherSearchQuery(e.target.value);
                        setIsTeacherDropdownOpen(true);
                      }}
                      onFocus={() => setIsTeacherDropdownOpen(true)}
                      onBlur={() => {
                        setTimeout(() => setIsTeacherDropdownOpen(false), 200);
                      }}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                      required
                    />
                    {isTeacherDropdownOpen && (
                      <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto z-50 animate-[fadeIn_0.15s_ease-out]">
                        {(() => {
                          const query = teacherSearchQuery.toLowerCase().trim();
                          const filtered = teachers.filter(t => 
                            t.full_name.toLowerCase().includes(query) ||
                            (t.division_label || "").toLowerCase().includes(query) ||
                            (t.division || "").toLowerCase().includes(query)
                          );

                          if (filtered.length === 0) {
                            return (
                              <div className="p-3 text-xs text-slate-400 font-bold">
                                Guru tidak ditemukan
                              </div>
                            );
                          }

                          return filtered.map(t => (
                            <button
                              type="button"
                              key={t.uid}
                              onClick={() => {
                                setStatusUid(t.uid);
                                setTeacherSearchQuery(`${t.full_name} (${t.division_label || t.division?.toUpperCase()})`);
                                setIsTeacherDropdownOpen(false);
                              }}
                              className="w-full text-left p-3 hover:bg-slate-50 border-b border-slate-100/50 last:border-b-0 text-xs font-bold text-slate-700 cursor-pointer flex justify-between items-center"
                            >
                              <span>{t.full_name}</span>
                              <span className="text-[9px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md uppercase font-black tracking-wider">
                                {t.division_label || t.division}
                              </span>
                            </button>
                          ));
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jenis Status</label>
                  <select
                    value={statusType}
                    onChange={e => handleStatusTypeChange(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer"
                  >
                    <option value="cuti_disetujui">Cuti Disetujui</option>
                    <option value="tugas_sekolah">Tugas Sekolah</option>
                    <option value="pelatihan">Pelatihan</option>
                    <option value="rapat_gabungan">Rapat Gabungan</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Efek Skor</label>
                  <select
                    value={statusScoreEffect}
                    onChange={e => setStatusScoreEffect(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer"
                  >
                    <option value="no_penalty">Bebas Denda (Cuti/Tugas)</option>
                    <option value="small_penalty">Potongan Ringan (Izin/Sakit)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Mulai</label>
                  <input type="date" value={statusDateStart}
                    onChange={e => setStatusDateStart(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    required />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Selesai</label>
                  <input type="date" value={statusDateEnd}
                    onChange={e => setStatusDateEnd(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    required />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Judul / Keterangan</label>
                <input type="text" value={statusTitle} placeholder="e.g. Cuti Melahirkan, Pelatihan Kurikulum"
                  onChange={e => setStatusTitle(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                  required />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Catatan</label>
                <textarea value={statusNotes} rows={3} placeholder="Catatan tambahan (e.g. Nomor Surat Tugas)..."
                  onChange={e => setStatusNotes(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-semibold font-sans text-slate-800" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setShowStatusModal(false)} disabled={savingStatus}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-200 disabled:opacity-50">
                  Batal
                </button>
                <button type="submit" disabled={savingStatus}
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50">
                  {savingStatus ? <><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...</> : "Simpan Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════ HOLIDAY MODAL ════════════ */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50 overflow-y-auto animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-level2 border-t-4 border-gold-accent my-8 animate-[scaleIn_0.2s_ease-out]">
            <div className="flex items-center justify-between border-b border-slate-100/80 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">
                {editingHolidayId ? "Ubah Hari Libur" : "Tambah Hari Libur"}
              </h3>
              <button onClick={() => setShowHolidayModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer leading-none">✕</button>
            </div>

            <form onSubmit={handleSubmitHoliday} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Libur</label>
                <input type="date" value={holidayDate}
                  onChange={e => setHolidayDate(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                  disabled={!!editingHolidayId}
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
                  <option value={0}>Libur / Tidak Wajib Absen (Bebas Alpha)</option>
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
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
