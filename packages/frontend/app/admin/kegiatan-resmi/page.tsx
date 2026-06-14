"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../../services/api";
import { useAuth } from "../../../context/authContext";
import { SchoolLogo } from "../../../components/SchoolLogo";
import {
  Calendar, Plus, Edit3, Trash2, MapPin, Users,
  Check, X, Loader2, ArrowLeft, Info, Settings,
  AlertCircle, ShieldAlert, Shield, ClipboardList, BarChart, LogOut
} from "lucide-react";
import dynamic from "next/dynamic";
import { isCoordinateInsideLampung } from "../../../utils/locationValidation";

const GoogleMapsLocationPicker = dynamic(
  () => import("../../../components/admin/GoogleMapsLocationPicker"),
  { ssr: false }
);

import { UserProfile } from "../../../types";

type AppliesToType = "all" | "division" | "selected_teachers";

export default function KegiatanResmiPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const now = new Date();

  // State List & Filters
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  
  const [filterMonth, setFilterMonth] = useState<string>(
    String(now.getMonth() + 1).padStart(2, "0")
  );
  const [filterYear, setFilterYear] = useState<number>(now.getFullYear());
  const [filterType, setFilterType] = useState<string>("all");
  const [filterDivision, setFilterDivision] = useState<string>("all");

  // State Modal Form
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formTitle, setFormTitle] = useState<string>("");
  const [formEventType, setFormEventType] = useState<string>("rapat_gabungan");
  const [formDateStart, setFormDateStart] = useState<string>("");
  const [formDateEnd, setFormDateEnd] = useState<string>("");
  const [formAppliesTo, setFormAppliesTo] = useState<AppliesToType>("all");
  const [formAllowedDivisions, setFormAllowedDivisions] = useState<string[]>([]);
  const [formAllowedTeachers, setFormAllowedTeachers] = useState<string[]>([]);
  const [formLocationName, setFormLocationName] = useState<string>("");
  const [formLatitude, setFormLatitude] = useState<number>(-5.398327);
  const [formLongitude, setFormLongitude] = useState<number>(105.191661);
  const [formRadius, setFormRadius] = useState<number>(100);
  const [formAllowCheckIn, setFormAllowCheckIn] = useState<boolean>(false);
  const [formAllowCheckOut, setFormAllowCheckOut] = useState<boolean>(true);
  const [formAffectsScore, setFormAffectsScore] = useState<number>(0);
  const [formNotes, setFormNotes] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);

  // Load Initial Data
  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getEvents(filterMonth, filterYear, filterDivision === "all" ? undefined : filterDivision, filterType === "all" ? undefined : filterType);
      setEvents(data || []);
    } catch (err) {
      console.error("Gagal memuat kegiatan resmi:", err);
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterYear, filterDivision, filterType]);

  const loadTeachers = async () => {
    try {
      const list = await api.getTeachers(false);
      setTeachers(list || []);
    } catch (err) {
      console.error("Gagal memuat daftar guru:", err);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadTeachers();
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setFormTitle("");
    setFormEventType("rapat_gabungan");
    setFormDateStart("");
    setFormDateEnd("");
    setFormAppliesTo("all");
    setFormAllowedDivisions([]);
    setFormAllowedTeachers([]);
    setFormLocationName("SMA Al-Karim");
    setFormLatitude(-5.39832747662437);
    setFormLongitude(105.19166139654126);
    setFormRadius(100);
    setFormAllowCheckIn(false);
    setFormAllowCheckOut(true);
    setFormAffectsScore(0);
    setFormNotes("");
    setShowModal(true);
  };

  const openEditModal = (event: any) => {
    setEditingId(event.id);
    setFormTitle(event.title);
    setFormEventType(event.event_type);
    setFormDateStart(event.date_start);
    setFormDateEnd(event.date_end);
    setFormAppliesTo(event.applies_to as AppliesToType);
    
    // Parse JSON safely
    try {
      setFormAllowedDivisions(event.allowed_divisions ? JSON.parse(event.allowed_divisions) : []);
    } catch {
      setFormAllowedDivisions([]);
    }
    try {
      setFormAllowedTeachers(event.allowed_teacher_uids ? JSON.parse(event.allowed_teacher_uids) : []);
    } catch {
      setFormAllowedTeachers([]);
    }

    setFormLocationName(event.location_name || "");
    setFormLatitude(event.latitude || -5.398327);
    setFormLongitude(event.longitude || 105.191661);
    setFormRadius(event.radius_meters || 100);
    setFormAllowCheckIn(event.allow_check_in === 1);
    setFormAllowCheckOut(event.allow_check_out === 1);
    setFormAffectsScore(event.affects_score || 0);
    setFormNotes(event.notes || "");
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus kegiatan resmi ini?")) return;
    try {
      await api.deleteEvent(id);
      alert("Kegiatan resmi berhasil dihapus.");
      loadEvents();
    } catch (err: any) {
      alert("Gagal menghapus kegiatan resmi: " + (err.message || err));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formDateStart || !formDateEnd) {
      alert("Nama kegiatan, Tanggal mulai, dan Tanggal selesai wajib diisi.");
      return;
    }

    if (!formLocationName?.trim() || formLatitude === undefined || formLongitude === undefined || isNaN(formLatitude) || isNaN(formLongitude) || !formRadius) {
      alert("Lokasi kegiatan belum lengkap. Pilih lokasi dari peta atau isi koordinat manual.");
      return;
    }

    if (!isCoordinateInsideLampung(parseFloat(formLatitude as any), parseFloat(formLongitude as any))) {
      alert("Lokasi kegiatan belum valid. Pilih lokasi di wilayah Lampung.");
      return;
    }

    if (formRadius < 25 || formRadius > 1000) {
      alert("Radius Absensi (meter) harus berkisar antara 25 dan 1000.");
      return;
    }

    setSubmitting(true);
    const eventData = {
      title: formTitle,
      event_type: formEventType,
      date_start: formDateStart,
      date_end: formDateEnd,
      applies_to: formAppliesTo,
      allowed_divisions: formAppliesTo === "division" ? JSON.stringify(formAllowedDivisions) : null,
      allowed_teacher_uids: formAppliesTo === "selected_teachers" ? JSON.stringify(formAllowedTeachers) : null,
      location_name: formLocationName || null,
      latitude: parseFloat(formLatitude as any),
      longitude: parseFloat(formLongitude as any),
      radius_meters: parseInt(formRadius as any),
      allow_check_in: formAllowCheckIn ? 1 : 0,
      allow_check_out: formAllowCheckOut ? 1 : 0,
      affects_score: formAffectsScore,
      notes: formNotes || null
    };

    try {
      if (editingId) {
        await api.updateEvent(editingId, eventData);
        alert("Kegiatan resmi berhasil diubah.");
      } else {
        await api.createEvent(eventData);
        alert("Kegiatan resmi berhasil disimpan.");
      }
      setShowModal(false);
      loadEvents();
    } catch (err: any) {
      alert("Gagal menyimpan kegiatan resmi: " + (err.message || err));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleDivisionSelection = (div: string) => {
    setFormAllowedDivisions(prev =>
      prev.includes(div) ? prev.filter(d => d !== div) : [...prev, div]
    );
  };

  const toggleTeacherSelection = (uid: string) => {
    setFormAllowedTeachers(prev =>
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const getEventLabel = (type: string) => {
    switch (type) {
      case "rapat_gabungan": return "Rapat Gabungan";
      case "pelatihan": return "Pelatihan / Diklat";
      case "tugas_sekolah": return "Tugas Sekolah";
      case "piket": return "Piket";
      case "kegiatan_khusus": return "Kegiatan Khusus";
      default: return type;
    }
  };

  return (
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans antialiased">
      {/* HEADER */}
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
              className="bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-white shadow-sm transition-all duration-200">
              <ClipboardList className="w-3.5 h-3.5 text-gold-accent" /> Kegiatan Resmi
            </button>
            <button onClick={() => router.push("/admin/status-khusus")}
              className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all">
              <Shield className="w-3.5 h-3.5 text-white/60" /> Cuti & Tugas
            </button>
          </div>
          <button onClick={async () => { if (confirm("Apakah Anda yakin ingin keluar?")) await logout(); }}
            className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-full transition-colors cursor-pointer"
            title="Keluar">
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>
      </header>

      <div className="w-full max-w-7xl mx-auto px-4 mt-6 space-y-6">
        {/* Title Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">
              Kegiatan Resmi & Lokasi Absensi Khusus
            </h2>
            <p className="text-xs text-slate-400 font-semibold font-sans mt-0.5">
              Atur rapat gabungan, pelatihan, tugas sekolah, dan lokasi check-out khusus.
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="flex items-center gap-1.5 py-2.5 px-4 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 text-gold-accent" />
            <span>Tambah Kegiatan Resmi</span>
          </button>
        </div>

        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm text-xs text-blue-700">
          <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Informasi Fungsi Kegiatan Resmi:</p>
            <p className="font-medium leading-relaxed">
              Kegiatan resmi memungkinkan guru untuk melakukan check-in / check-out dari koordinat lokasi yang ditentukan (misalnya lokasi rapat gabungan di SMA Al-Karim atau lokasi pelatihan luar sekolah) tanpa mendapatkan peringatan di luar koordinat.
            </p>
          </div>
        </div>

        {/* Filters */}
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

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Settings className="w-4 h-4 text-gold-accent flex-shrink-0" />
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="all">Semua Jenis Kegiatan</option>
              <option value="rapat_gabungan">Rapat Gabungan</option>
              <option value="pelatihan">Pelatihan</option>
              <option value="tugas_sekolah">Tugas Sekolah</option>
              <option value="piket">Piket</option>
              <option value="kegiatan_khusus">Kegiatan Khusus</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Users className="w-4 h-4 text-gold-accent flex-shrink-0" />
            <select
              value={filterDivision}
              onChange={e => setFilterDivision(e.target.value)}
              className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="all">Semua Divisi</option>
              <option value="tk">TK</option>
              <option value="sd">SD</option>
              <option value="smp">SMP</option>
              <option value="sma">SMA</option>
            </select>
          </div>
        </div>

        {/* List of Events */}
        {loading ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-primary-navy animate-spin" />
            <p className="text-xs text-slate-400 font-bold">Memuat kegiatan resmi...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3 text-center">
            <Calendar className="w-12 h-12 text-slate-200" />
            <h4 className="text-sm font-extrabold text-slate-700">Belum Ada Kegiatan Resmi</h4>
            <p className="text-xs text-slate-400 max-w-sm">
              Tidak ditemukan kegiatan resmi pada periode ini. Klik "Tambah Kegiatan Resmi" untuk membuat baru.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {events.map((event) => (
              <div key={event.id} className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4 relative overflow-hidden">
                {/* Accent line based on type */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gold-accent" />

                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border border-slate-200">
                        {getEventLabel(event.event_type)}
                      </span>
                      <h3 className="text-base font-extrabold text-primary-navy mt-1 tracking-tight">
                        {event.title}
                      </h3>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(event)}
                        className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-xl transition-all cursor-pointer border border-slate-100"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(event.id)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 rounded-xl transition-all cursor-pointer border border-rose-100"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-500 font-semibold">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {event.date_start} s/d {event.date_end}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-700">
                        {event.location_name || "Tanpa Lokasi Koordinat"}
                        {event.latitude && ` (${event.latitude.toFixed(4)}, ${event.longitude.toFixed(4)})`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Berlaku:{" "}
                        {event.applies_to === "all" ? (
                          <span className="text-emerald-600 font-bold uppercase">Semua Guru</span>
                        ) : event.applies_to === "division" ? (
                          <span className="text-indigo-600 font-bold uppercase">
                            Divisi ({(() => {
                              try {
                                return JSON.parse(event.allowed_divisions || "[]").join(", ").toUpperCase();
                              } catch {
                                return event.allowed_divisions;
                              }
                            })()})
                          </span>
                        ) : (
                          <span className="text-amber-600 font-bold uppercase">Guru Tertentu</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                    <span className={`px-2 py-0.5 rounded-lg border ${event.allow_check_in === 1 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                      Check-In: {event.allow_check_in === 1 ? "YA" : "TIDAK"}
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg border ${event.allow_check_out === 1 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                      Check-Out: {event.allow_check_out === 1 ? "YA" : "TIDAK"}
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg border ${event.affects_score === 0 ? 'bg-amber-50 text-amber-700 border-amber-100' : 'bg-indigo-50 text-indigo-700 border-indigo-100'}`}>
                      {event.affects_score === 0 ? "Tidak Pengaruh Skor" : "Mengurangi Skor Normal"}
                    </span>
                  </div>
                </div>

                {event.notes && (
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs text-slate-500 font-medium italic">
                    {event.notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FORM MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50 overflow-y-auto animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-level2 border-t-4 border-gold-accent my-8 animate-[scaleIn_0.2s_ease-out]">
            <div className="flex items-center justify-between border-b border-slate-100/80 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">
                {editingId ? "Ubah Kegiatan Resmi" : "Tambah Kegiatan Resmi"}
              </h3>
              <button onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold cursor-pointer leading-none">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Kegiatan</label>
                <input type="text" value={formTitle} placeholder="e.g. Rapat Anggota Tahunan, Pelatihan Guru"
                  onChange={e => setFormTitle(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                  required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jenis Kegiatan</label>
                  <select value={formEventType}
                    onChange={e => setFormEventType(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                    <option value="rapat_gabungan">Rapat Gabungan</option>
                    <option value="pelatihan">Pelatihan</option>
                    <option value="tugas_sekolah">Tugas Sekolah</option>
                    <option value="piket">Piket</option>
                    <option value="kegiatan_khusus">Kegiatan Khusus</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pengaruh Ke Skor</label>
                  <select value={formAffectsScore}
                    onChange={e => setFormAffectsScore(parseInt(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                    <option value={0}>Tidak memengaruhi skor (Bebas Alpha)</option>
                    <option value={1}>Mengikuti aturan normal</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Mulai</label>
                  <input type="date" value={formDateStart}
                    onChange={e => setFormDateStart(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    required />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Selesai</label>
                  <input type="date" value={formDateEnd}
                    onChange={e => setFormDateEnd(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 font-sans text-xs font-bold text-slate-800"
                    required />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Berlaku Untuk</label>
                <select value={formAppliesTo}
                  onChange={e => setFormAppliesTo(e.target.value as AppliesToType)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-extrabold text-slate-800 cursor-pointer">
                  <option value="all">Semua Guru</option>
                  <option value="division">Divisi Tertentu</option>
                  <option value="selected_teachers">Guru Tertentu</option>
                </select>
              </div>

              {formAppliesTo === "division" && (
                <div className="space-y-2 bg-slate-55 p-3.5 rounded-2xl border border-slate-200">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pilih Divisi</label>
                  <div className="flex gap-4">
                    {["tk", "sd", "smp", "sma"].map(div => (
                      <label key={div} className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formAllowedDivisions.includes(div)}
                          onChange={() => toggleDivisionSelection(div)}
                          className="rounded text-primary-navy focus:ring-primary-navy w-4 h-4 cursor-pointer"
                        />
                        <span className="uppercase">{div}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {formAppliesTo === "selected_teachers" && (
                <div className="space-y-2 bg-slate-55 p-3.5 rounded-2xl border border-slate-200">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pilih Guru</label>
                  <div className="max-h-36 overflow-y-auto space-y-2 pr-1">
                    {teachers.map(t => (
                      <label key={t.uid} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formAllowedTeachers.includes(t.uid)}
                          onChange={() => toggleTeacherSelection(t.uid)}
                          className="rounded text-primary-navy focus:ring-primary-navy w-4 h-4 cursor-pointer"
                        />
                        <span className="font-semibold">{t.full_name}</span>
                        <span className="text-[10px] text-slate-400 uppercase font-extrabold">({t.division_label || t.division})</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Location Name Input */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Lokasi Kegiatan</label>
                <input type="text" value={formLocationName} placeholder="e.g. SMA Al-Karim, Hotel Santika"
                  onChange={e => setFormLocationName(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                  required
                />
              </div>

              {/* Radius Input */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Radius Absensi (Meter)</label>
                <input type="number" value={formRadius} min={25} max={1000} placeholder="100"
                  onChange={e => setFormRadius(parseInt(e.target.value) || 0)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-bold text-slate-800"
                  required
                />
              </div>

              {/* Google Maps Location Picker Component */}
              <GoogleMapsLocationPicker
                value={{
                  location_name: formLocationName,
                  latitude: formLatitude,
                  longitude: formLongitude,
                  radius_meters: formRadius,
                }}
                onChange={(val) => {
                  setFormLocationName(val.location_name);
                  setFormLatitude(val.latitude);
                  setFormLongitude(val.longitude);
                  setFormRadius(val.radius_meters);
                }}
              />

              {/* Advanced Manual Coordinate Fallback Accordion */}
              <details className="group border border-slate-200/60 bg-slate-50 rounded-2xl overflow-hidden font-sans">
                <summary className="flex justify-between items-center p-3 cursor-pointer select-none text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-700">
                  <span>Input Koordinat Manual</span>
                  <span className="transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="p-3 border-t border-slate-100 grid grid-cols-2 gap-3 bg-white">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-slate-450 uppercase tracking-wider">Latitude</label>
                    <input type="number" step="any" value={formLatitude}
                      onChange={e => setFormLatitude(parseFloat(e.target.value) || 0)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-slate-450 uppercase tracking-wider">Longitude</label>
                    <input type="number" step="any" value={formLongitude}
                      onChange={e => setFormLongitude(parseFloat(e.target.value) || 0)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800" />
                  </div>
                </div>
              </details>

              <div className="flex gap-4 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAllowCheckIn}
                    onChange={e => setFormAllowCheckIn(e.target.checked)}
                    className="rounded text-primary-navy focus:ring-primary-navy w-4 h-4 cursor-pointer"
                  />
                  <span>Izinkan Check-In di Sini?</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAllowCheckOut}
                    onChange={e => setFormAllowCheckOut(e.target.checked)}
                    className="rounded text-primary-navy focus:ring-primary-navy w-4 h-4 cursor-pointer"
                  />
                  <span>Izinkan Check-Out di Sini?</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Catatan</label>
                <textarea value={formNotes} rows={3} placeholder="Catatan tambahan (opsional)..."
                  onChange={e => setFormNotes(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-semibold font-sans text-slate-800" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} disabled={submitting}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-200 disabled:opacity-50">
                  Batal
                </button>
                <button type="submit" disabled={submitting}
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50">
                  {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...</> : "Simpan Kegiatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
