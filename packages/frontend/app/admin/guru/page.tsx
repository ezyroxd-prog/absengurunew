"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "../../../context/authContext";
import { useRouter } from "next/navigation";
import { api } from "../../../services/api";
import { SchoolLogo } from "../../../components/SchoolLogo";
import { FaceEnrollmentUploader } from "../../../components/admin/FaceEnrollmentUploader";
import TeacherProfileDrawer from "../../../components/admin/TeacherProfileDrawer";
import { TeacherAvatar } from "../../../components/admin/dashboard/TeacherAvatar";
import { DivisionBadge } from "../../../components/admin/dashboard/DivisionBadge";
import { StatusBadge } from "../../../components/admin/dashboard/StatusBadge";
import { UserProfile, AttendanceRecord, TeacherScore } from "../../../types";
import { 
  Users, 
  Plus, 
  Loader2, 
  LogOut, 
  Search, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Pencil,
  ClipboardList,
  BarChart,
  Filter,
  RotateCcw,
  Archive,
  UserCheck,
  Trash2,
  AlertTriangle,
  MoreVertical,
  CheckCircle,
  XCircle,
  ToggleLeft,
  ToggleRight,
  BookOpen,
  Award,
  Shield
} from "lucide-react";

export default function AdminKelolaGuruPage() {
  const { logout, user: currentUser } = useAuth();
  const router = useRouter();

  // Core list of teachers
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterDivision, setFilterDivision] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterBiometric, setFilterBiometric] = useState<string>("all");
  const [showArchived, setShowArchived] = useState<boolean>(false);

  // Active Dropdown state (for row actions)
  const [activeDropdownUid, setActiveDropdownUid] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Drawer selected teacher
  const [selectedTeacher, setSelectedTeacher] = useState<UserProfile | null>(null);

  // Create new state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDivision, setNewDivision] = useState<"tk" | "sd" | "smp" | "sma">("sd");

  // Face enrollment states for creation
  const [faceDescriptor, setFaceDescriptor] = useState<number[] | null>(null);
  const [facePhotoFile, setFacePhotoFile] = useState<File | null>(null);
  const [faceVerified, setFaceVerified] = useState<boolean>(false);
  const [savingTeacher, setSavingTeacher] = useState<boolean>(false);

  // Edit states
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editingTeacher, setEditingTeacher] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDivision, setEditDivision] = useState<"tk" | "sd" | "smp" | "sma">("sd");
  const [editFaceDescriptor, setEditFaceDescriptor] = useState<number[] | null>(null);
  const [editFacePhotoFile, setEditFacePhotoFile] = useState<File | null>(null);
  const [editFaceVerified, setEditFaceVerified] = useState<boolean>(false);
  const [isChangingFace, setIsChangingFace] = useState<boolean>(false);
  const [updatingTeacher, setUpdatingTeacher] = useState<boolean>(false);

  // Permanent Delete Modal states
  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    teacher: UserProfile;
    typedConfirm: string;
    understandCheckbox: boolean;
  } | null>(null);

  // Modal alert/confirms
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

  const loadAllTeachersData = async () => {
    setLoading(true);
    try {
      // Load all teachers including deleted, so we can filter clientside
      const data = await api.getTeachers(true);
      setTeachers(data);
    } catch (e) {
      console.error("Gagal memuat daftar guru:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTeachersData();
  }, []);

  // Handle clicking outside of active action dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdownUid(null);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleToggleStatus = (uid: string, currentStatus: boolean) => {
    setActiveDropdownUid(null);
    setConfirmModal({
      show: true,
      title: `${currentStatus ? "Menonaktifkan" : "Mengaktifkan"} Akun Guru`,
      message: `Apakah Anda yakin ingin ${currentStatus ? "menonaktifkan" : "mengaktifkan"} akun guru ini?`,
      onConfirm: async () => {
        try {
          await api.toggleTeacherStatus(uid, !currentStatus);
          await loadAllTeachersData();
          // Update drawer state if open
          if (selectedTeacher && selectedTeacher.uid === uid) {
            setSelectedTeacher(prev => prev ? { ...prev, is_active: !currentStatus } : null);
          }
          setAlertModal({
            show: true,
            title: "Sukses",
            message: `Akun guru berhasil ${!currentStatus ? "diaktifkan" : "dinonaktifkan"}.`
          });
        } catch (e) {
          setAlertModal({
            show: true,
            title: "Gagal",
            message: "Gagal memperbarui status akun."
          });
        }
      }
    });
  };

  const handleArchiveTeacher = (t: UserProfile) => {
    setActiveDropdownUid(null);
    setConfirmModal({
      show: true,
      title: "Arsipkan Guru",
      message: `Apakah Anda yakin ingin mengarsipkan ${t.full_name}? Guru yang diarsipkan tidak akan muncul di daftar aktif absensi, namun riwayat kehadirannya tetap aman disimpan.`,
      onConfirm: async () => {
        try {
          await api.archiveTeacher(t.uid);
          await loadAllTeachersData();
          // Close or update drawer if open
          if (selectedTeacher && selectedTeacher.uid === t.uid) {
            setSelectedTeacher(null);
          }
          setAlertModal({
            show: true,
            title: "Sukses",
            message: "Guru berhasil diarsipkan."
          });
        } catch (e) {
          setAlertModal({
            show: true,
            title: "Gagal",
            message: "Gagal mengarsipkan guru."
          });
        }
      }
    });
  };

  const handleRestoreTeacher = (t: UserProfile) => {
    setActiveDropdownUid(null);
    setConfirmModal({
      show: true,
      title: "Pulihkan Guru",
      message: `Apakah Anda yakin ingin memulihkan ${t.full_name} ke daftar guru aktif kembali?`,
      onConfirm: async () => {
        try {
          await api.restoreTeacher(t.uid);
          await loadAllTeachersData();
          // Close or update drawer if open
          if (selectedTeacher && selectedTeacher.uid === t.uid) {
            setSelectedTeacher(null);
          }
          setAlertModal({
            show: true,
            title: "Sukses",
            message: "Guru berhasil dipulihkan."
          });
        } catch (e) {
          setAlertModal({
            show: true,
            title: "Gagal",
            message: "Gagal memulihkan guru."
          });
        }
      }
    });
  };

  const executeSafeDelete = async (uid: string) => {
    setSavingTeacher(true);
    try {
      await api.deleteTeacherPermanent(uid);
      await loadAllTeachersData();
      if (selectedTeacher && selectedTeacher.uid === uid) {
        setSelectedTeacher(null);
      }
      setDeleteModal(null);
      setAlertModal({
        show: true,
        title: "Operasi Selesai",
        message: "Alternatif aman dijalankan. Guru berhasil diarsipkan dan upaya penghapusan permanen telah dicatat dalam log audit keamanan."
      });
    } catch (e: any) {
      setAlertModal({
        show: true,
        title: "Gagal",
        message: e.message || "Gagal memproses penghapusan guru."
      });
    } finally {
      setSavingTeacher(false);
    }
  };

  const openEditModal = (t: UserProfile) => {
    setActiveDropdownUid(null);
    setEditingTeacher(t);
    setEditFullName(t.full_name);
    setEditPhone(t.phone || "");
    setEditDivision(t.division || "sd");
    setEditFaceDescriptor(t.face_descriptor || null);
    setEditFacePhotoFile(null);
    setEditFaceVerified(!!(t.face_descriptor && t.face_descriptor.length === 128));
    setIsChangingFace(false);
    setShowEditModal(true);
  };

  const handleCreateTeacher = async () => {
    if (!newFullName || !newEmail || !newPhone || !newPassword) {
      setAlertModal({
        show: true,
        title: "Biodata Tidak Lengkap",
        message: "Mohon lengkapi seluruh biodata guru termasuk password."
      });
      return;
    }

    if (newPassword.length < 6) {
      setAlertModal({
        show: true,
        title: "Password Terlalu Pendek",
        message: "Password guru minimal harus berisi 6 karakter."
      });
      return;
    }

    if (!facePhotoFile || !faceDescriptor || faceDescriptor.length !== 128 || !faceVerified) {
      setAlertModal({
        show: true,
        title: "Verifikasi Diperlukan",
        message: "Foto wajah wajib diverifikasi sebelum menyimpan guru."
      });
      return;
    }

    setSavingTeacher(true);
    try {
      // 1. Upload photo
      let photoUrl = "";
      try {
        const uploadRes = await api.uploadFile(facePhotoFile);
        photoUrl = uploadRes.url;
      } catch (err) {
        throw new Error("Gagal mengunggah foto wajah ke penyimpanan.");
      }

      // 2. Save teacher database record
      await api.createTeacher({
        full_name: newFullName,
        email: newEmail,
        phone: newPhone,
        face_descriptor: faceDescriptor,
        photo_url: photoUrl,
        password: newPassword,
        division: newDivision
      });

      setAlertModal({
        show: true,
        title: "Sukses",
        message: "Akun guru berhasil didaftarkan."
      });

      // Reset state and exit modal
      setShowAddModal(false);
      setNewFullName("");
      setNewEmail("");
      setNewPhone("");
      setNewPassword("");
      setNewDivision("sd");
      setFacePhotoFile(null);
      setFaceDescriptor(null);
      setFaceVerified(false);

      await loadAllTeachersData();
    } catch (e: any) {
      setAlertModal({
        show: true,
        title: "Gagal",
        message: e.message || "Gagal menyimpan data guru."
      });
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleUpdateTeacher = async () => {
    if (!editingTeacher) return;
    if (!editFullName || !editPhone) {
      setAlertModal({
        show: true,
        title: "Biodata Tidak Lengkap",
        message: "Mohon lengkapi seluruh biodata guru."
      });
      return;
    }

    if (!editFaceDescriptor || editFaceDescriptor.length !== 128 || !editFaceVerified) {
      setAlertModal({
        show: true,
        title: "Verifikasi Diperlukan",
        message: "Foto wajah wajib diverifikasi sebelum menyimpan guru."
      });
      return;
    }

    setUpdatingTeacher(true);
    try {
      let finalPhotoUrl = editingTeacher.photo_url || "";

      // If user replaced biometric details
      if (isChangingFace && editFacePhotoFile && editFaceDescriptor) {
        try {
          const uploadRes = await api.uploadFile(editFacePhotoFile);
          finalPhotoUrl = uploadRes.url;
        } catch (err) {
          throw new Error("Gagal mengunggah foto wajah baru.");
        }

        // Write descriptor and url safely
        await api.updateTeacherFaceData(editingTeacher.uid, editFaceDescriptor, finalPhotoUrl);
      }

      // Save other bio fields
      await api.updateTeacher(editingTeacher.uid, {
        full_name: editFullName,
        phone: editPhone,
        division: editDivision
      });

      setAlertModal({
        show: true,
        title: "Sukses",
        message: "Data guru berhasil diubah."
      });

      setShowEditModal(false);
      setEditingTeacher(null);
      setEditFullName("");
      setEditPhone("");
      setEditDivision("sd");
      setEditFaceDescriptor(null);
      setEditFacePhotoFile(null);
      setEditFaceVerified(false);
      setIsChangingFace(false);

      await loadAllTeachersData();
    } catch (e: any) {
      setAlertModal({
        show: true,
        title: "Gagal",
        message: e.message || "Gagal menyimpan data guru."
      });
    } finally {
      setUpdatingTeacher(false);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setFilterDivision("all");
    setFilterStatus("all");
    setFilterBiometric("all");
    setShowArchived(false);
  };

  // Filter and Search Logic
  const filteredTeachers = useMemo(() => {
    return teachers.filter(t => {
      // 1. Archive Status Filter
      const isArchived = !!t.is_deleted;
      if (!showArchived && isArchived) return false;
      if (showArchived && !isArchived) return false; // Show only archived teachers when toggled

      // 2. Search query filter
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesName = t.full_name?.toLowerCase().includes(query);
        const matchesEmail = t.email?.toLowerCase().includes(query);
        const matchesPhone = t.phone?.includes(query);
        if (!matchesName && !matchesEmail && !matchesPhone) return false;
      }

      // 3. Division Filter
      if (filterDivision !== "all") {
        if (t.division !== filterDivision) return false;
      }

      // 4. Account Status Filter
      if (filterStatus !== "all") {
        const checkActive = filterStatus === "active";
        if (t.is_active !== checkActive) return false;
      }

      // 5. Biometric Status Filter
      if (filterBiometric !== "all") {
        const hasBiometric = !!(t.face_descriptor && t.face_descriptor.length === 128);
        const wantBiometric = filterBiometric === "enrolled";
        if (hasBiometric !== wantBiometric) return false;
      }

      return true;
    });
  }, [teachers, searchQuery, filterDivision, filterStatus, filterBiometric, showArchived]);

  // Compute Metrics (always based on non-archived active base)
  const metrics = useMemo(() => {
    const activeBase = teachers.filter(t => !t.is_deleted);
    const total = activeBase.length;
    const active = activeBase.filter(t => t.is_active).length;
    const inactive = total - active;
    const faceEnrolled = activeBase.filter(t => t.face_descriptor && t.face_descriptor.length === 128).length;
    const faceNotEnrolled = total - faceEnrolled;
    const tk = activeBase.filter(t => t.division === "tk").length;
    const sd = activeBase.filter(t => t.division === "sd").length;
    const smp = activeBase.filter(t => t.division === "smp").length;
    const sma = activeBase.filter(t => t.division === "sma").length;

    return { total, active, inactive, faceEnrolled, faceNotEnrolled, tk, sd, smp, sma };
  }, [teachers]);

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
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans selection:bg-gold-accent/25">
      
      {/* Admin Navbar */}
      <header className="w-full max-w-7xl mx-auto bg-primary-navy text-white px-5 py-3.5 flex items-center justify-between shadow-lg sticky top-0 z-40 rounded-b-3xl">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center p-1.5 shadow-md flex-shrink-0">
            <SchoolLogo size={30} />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-none">AbsenGuru Admin</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-0.5">Sekolah Alam Al-Karim</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <div className="hidden md:flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-widest">
            <button onClick={() => router.push("/admin/dashboard")} className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"><ClipboardList className="w-3.5 h-3.5 text-white/60" /> Dashboard</button>
            <button onClick={() => router.push("/admin/rekap")} className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"><BarChart className="w-3.5 h-3.5 text-white/60" /> Rekap</button>
            <button onClick={() => router.push("/admin/guru")} className="bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-white shadow-sm transition-all duration-200"><Users className="w-3.5 h-3.5 text-gold-accent" /> Kelola Guru</button>
            <button onClick={() => router.push("/admin/kegiatan-resmi")} className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"><ClipboardList className="w-3.5 h-3.5 text-white/60" /> Kegiatan Resmi</button>
            <button onClick={() => router.push("/admin/status-khusus")} className="text-white/80 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"><Shield className="w-3.5 h-3.5 text-white/60" /> Cuti & Tugas</button>
          </div>

          <button 
            onClick={handleLogoutAction}
            className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-full transition-colors cursor-pointer"
            title="Keluar"
          >
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="w-full max-w-7xl mx-auto px-4 mt-6 space-y-6">
        
        {/* Title bar and triggers */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">Ketenagaan / Kelola Guru</h2>
            <p className="text-xs text-slate-500 mt-0.5">Kelola data guru, divisi, akun, dan biometrik wajah untuk sistem absensi.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden lg:block text-right">
              <span className="text-[10px] text-slate-450 font-bold block leading-none">Pendaftaran Baru</span>
              <span className="text-[9px] text-slate-400 mt-1 block">Tambahkan guru baru & daftarkan wajah.</span>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="py-2.5 px-4 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-[0.98]"
              id="open-add-guru-modal-btn"
            >
              <Plus className="w-4 h-4 text-gold-accent" />
              <span>Daftar Guru</span>
            </button>
          </div>
        </div>

        {/* ── SUMMARY CARDS ── */}
        <div className="flex items-center gap-3.5 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin md:mx-0 md:px-0 md:grid md:grid-cols-9">
          {/* Total */}
          <div className="flex-shrink-0 w-36 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-navy/5 flex items-center justify-center text-primary-navy">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-black text-primary-navy block font-sans leading-none">{metrics.total}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Total Guru</span>
            </div>
          </div>
          {/* Aktif */}
          <div className="flex-shrink-0 w-36 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-black text-emerald-700 block font-sans leading-none">{metrics.active}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Aktif</span>
            </div>
          </div>
          {/* Nonaktif */}
          <div className="flex-shrink-0 w-36 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <XCircle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-black text-rose-700 block font-sans leading-none">{metrics.inactive}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Nonaktif</span>
            </div>
          </div>
          {/* Wajah Terdaftar */}
          <div className="flex-shrink-0 w-38 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-black text-emerald-700 block font-sans leading-none">{metrics.faceEnrolled}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Wajah OK</span>
            </div>
          </div>
          {/* Belum Terdaftar */}
          <div className="flex-shrink-0 w-38 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-black text-rose-700 block font-sans leading-none">{metrics.faceNotEnrolled}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Belum R.</span>
            </div>
          </div>
          {/* TK */}
          <div className="flex-shrink-0 w-32 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-navy/5 flex items-center justify-center text-primary-navy/85 font-extrabold text-xs font-sans">TK</div>
            <div>
              <span className="text-sm font-black text-primary-navy block font-sans leading-none">{metrics.tk}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Unit TK</span>
            </div>
          </div>
          {/* SD */}
          <div className="flex-shrink-0 w-32 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-navy/5 flex items-center justify-center text-primary-navy/85 font-extrabold text-xs font-sans">SD</div>
            <div>
              <span className="text-sm font-black text-primary-navy block font-sans leading-none">{metrics.sd}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Unit SD</span>
            </div>
          </div>
          {/* SMP */}
          <div className="flex-shrink-0 w-32 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-navy/5 flex items-center justify-center text-primary-navy/85 font-extrabold text-xs font-sans">SMP</div>
            <div>
              <span className="text-sm font-black text-primary-navy block font-sans leading-none">{metrics.smp}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Unit SMP</span>
            </div>
          </div>
          {/* SMA */}
          <div className="flex-shrink-0 w-32 md:w-auto bg-white border border-slate-100 rounded-2xl p-3 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary-navy/5 flex items-center justify-center text-primary-navy/85 font-extrabold text-xs font-sans">SMA</div>
            <div>
              <span className="text-sm font-black text-primary-navy block font-sans leading-none">{metrics.sma}</span>
              <span className="text-[9px] font-bold text-slate-400 block mt-0.5 uppercase tracking-wide">Unit SMA</span>
            </div>
          </div>
        </div>

        {/* Toolbar Filter search */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-4" id="search-guru-toolbar">
          <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-center">
            {/* Search query input */}
            <div className="relative w-full lg:max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Cari guru berdasarkan nama, email, atau nomor HP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs transition-all font-sans text-slate-800 font-semibold"
              />
            </div>

            {/* Quick reset and archived toggler */}
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => setShowArchived(!showArchived)}
                className={`py-2 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  showArchived 
                    ? "bg-amber-600 border-amber-600 text-white shadow-sm" 
                    : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-100"
                }`}
              >
                <Archive className="w-4 h-4" />
                <span>{showArchived ? "Tampilkan Guru Diarsipkan" : "Guru Aktif/Nonarsip"}</span>
              </button>

              <button
                onClick={handleResetFilters}
                className="py-2 px-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>
          </div>

          {/* Filter controls row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-50">
            {/* Division Filter */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Unit Divisi</label>
              <select
                value={filterDivision}
                onChange={(e) => setFilterDivision(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
              >
                <option value="all">Semua Divisi</option>
                <option value="tk">Masa TK</option>
                <option value="sd">Unit SD</option>
                <option value="smp">Unit SMP</option>
                <option value="sma">Unit SMA</option>
              </select>
            </div>

            {/* Account Status Filter */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status Akun</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>

            {/* Biometric Status Filter */}
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Verifikasi Biometrik Wajah</label>
              <select
                value={filterBiometric}
                onChange={(e) => setFilterBiometric(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
              >
                <option value="all">Semua Biometrik</option>
                <option value="enrolled">Wajah Terdaftar</option>
                <option value="not_enrolled">Belum Terdaftar</option>
              </select>
            </div>
          </div>
        </div>

        {/* LOADING STATE */}
        {loading ? (
          <div className="w-full bg-white rounded-2xl p-16 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary-navy" />
            <span className="text-xs font-bold text-slate-400 font-sans">Memuat data guru...</span>
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="w-full bg-white rounded-2xl p-16 shadow-sm border border-dashed border-slate-200 text-center flex flex-col items-center justify-center">
            <Users className="w-12 h-12 text-slate-200 mb-3" />
            <h5 className="text-sm font-bold text-primary-navy">Tidak ada guru yang cocok dengan filter.</h5>
            <p className="text-xs text-slate-400 mt-1">Coba sesuaikan kata kunci pencarian atau bersihkan filter di atas.</p>
          </div>
        ) : (
          <>
            {/* MOBILE ONLY CARD LAYOUT */}
            <div className="space-y-4 md:hidden animate-[fadeIn_0.2s_ease-out]" id="mobile-guru-cards-deck">
              {filteredTeachers.map(t => {
                const hasBiometric = !!(t.face_descriptor && t.face_descriptor.length === 128);
                const isArchived = !!t.is_deleted;
                return (
                  <div key={t.uid} className={`bg-white rounded-2xl p-4 border shadow-sm flex flex-col space-y-3 relative overflow-hidden ${
                    isArchived ? "border-amber-200 bg-amber-50/10" : "border-slate-100"
                  }`}>
                    {isArchived && (
                      <div className="absolute top-0 right-0 bg-amber-600 text-white text-[8px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-bl-xl">
                        DIARSIPKAN
                      </div>
                    )}
                    
                    <div className="flex items-start gap-3" onClick={() => setSelectedTeacher(t)}>
                      <TeacherAvatar photoUrl={t.photo_url} name={t.full_name} size={48} className="border border-slate-150 shadow-sm flex-shrink-0" />
                      
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs font-extrabold text-primary-navy truncate">{t.full_name}</h4>
                          <DivisionBadge division={t.division} />
                        </div>
                        <div className="space-y-0.5 mt-2 text-[10px] text-slate-500 font-sans">
                          <p className="flex items-center gap-1.5 truncate"><Mail className="w-3.5 h-3.5 text-slate-350" /> {t.email}</p>
                          <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-350" /> {t.phone || "—"}</p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 text-[9px] font-bold font-sans">
                      <div className="bg-slate-50 rounded-xl p-2 border border-slate-100 flex flex-col justify-center">
                        <span className="text-[7px] text-slate-400 block uppercase">Biometrik</span>
                        {hasBiometric ? (
                          <span className="text-emerald-700 font-bold block mt-0.5">Wajah Terdaftar ✓</span>
                        ) : (
                          <span className="text-rose-700 font-bold block mt-0.5">Belum Terdaftar</span>
                        )}
                      </div>
                      <div className="bg-slate-50 rounded-xl p-2 border border-slate-100 flex flex-col justify-center">
                        <span className="text-[7px] text-slate-400 block uppercase">Akun</span>
                        {isArchived ? (
                          <span className="text-amber-700 font-bold block mt-0.5">Diarsipkan</span>
                        ) : (
                          <span className={`${t.is_active ? "text-emerald-700" : "text-rose-700"} font-bold block mt-0.5`}>
                            {t.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions bar */}
                    <div className="pt-2 border-t border-slate-50 flex items-center justify-between">
                      <button
                        onClick={() => setSelectedTeacher(t)}
                        className="text-[10px] font-extrabold text-primary-navy"
                      >
                        Detail Profil →
                      </button>

                      <div className="flex gap-2">
                        <button
                          onClick={() => openEditModal(t)}
                          className="text-[10px] font-bold px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        <div className="relative">
                          <button
                            onClick={() => setActiveDropdownUid(activeDropdownUid === t.uid ? null : t.uid)}
                            className="p-1.5 bg-slate-150 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {activeDropdownUid === t.uid && (
                            <div className="absolute right-0 bottom-full mb-1 bg-white border border-slate-150 rounded-xl shadow-lg py-1.5 w-40 z-30 font-sans text-xs">
                              {isArchived ? (
                                <button
                                  onClick={() => handleRestoreTeacher(t)}
                                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-emerald-600 font-bold flex items-center gap-1.5"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Pulihkan Guru</span>
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleToggleStatus(t.uid, t.is_active)}
                                    className={`w-full text-left px-3.5 py-2 hover:bg-slate-50 font-bold flex items-center gap-1.5 ${
                                      t.is_active ? "text-amber-600" : "text-emerald-600"
                                    }`}
                                  >
                                    {t.is_active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                                    <span>{t.is_active ? "Deaktivasi" : "Aktivasi"}</span>
                                  </button>
                                  <button
                                    onClick={() => handleArchiveTeacher(t)}
                                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-amber-600 font-bold flex items-center gap-1.5"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                    <span>Arsipkan</span>
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => {
                                  setActiveDropdownUid(null);
                                  setDeleteModal({
                                    show: true,
                                    teacher: t,
                                    typedConfirm: "",
                                    understandCheckbox: false
                                  });
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-red-600 font-bold flex items-center gap-1.5 border-t border-slate-50 mt-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus Permanen</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP TABLE VIEW */}
            <div className="hidden md:block bg-white rounded-2xl shadow-level1 border border-slate-100 overflow-visible animate-[fadeIn_0.2s_ease-out]" id="desktop-guru-table">
              <table className="w-full border-collapse text-left text-sm overflow-visible">
                <thead className="bg-[#FAF9F5] border-b border-slate-100">
                  <tr className="text-xs uppercase text-slate-400 font-extrabold tracking-widest">
                    <th className="py-4 px-5">Bapak/Ibu Guru</th>
                    <th className="py-4 px-5">Kontak</th>
                    <th className="py-4 px-5">Biometrik Wajah</th>
                    <th className="py-4 px-5 text-center">Status Akun</th>
                    <th className="py-4 px-5 text-center">Aksi Operasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                  {filteredTeachers.map(t => {
                    const hasBiometric = !!(t.face_descriptor && t.face_descriptor.length === 128);
                    const isArchived = !!t.is_deleted;
                    return (
                      <tr key={t.uid} className={`hover:bg-slate-50/50 transition-colors ${
                        isArchived ? "bg-amber-50/10 text-slate-400" : ""
                      }`}>
                        <td className="py-3.5 px-5 cursor-pointer" onClick={() => setSelectedTeacher(t)}>
                          <div className="flex items-center gap-3">
                            <TeacherAvatar photoUrl={t.photo_url} name={t.full_name} size={40} className="border border-slate-200 shadow-sm" />
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-extrabold text-[#0B2A5B] hover:underline">{t.full_name}</p>
                                <DivisionBadge division={t.division} />
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold font-sans mt-0.5 block">ID: {t.uid}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 space-y-0.5">
                          <p className="flex items-center gap-1.5 font-sans font-semibold text-slate-600"><Mail className="w-3.5 h-3.5 text-slate-350" /> {t.email}</p>
                          <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500"><Phone className="w-3.5 h-3.5 text-slate-350" /> {t.phone || "—"}</p>
                        </td>
                        <td className="py-3.5 px-5">
                          {hasBiometric ? (
                            <div className="space-y-0.5">
                              <span className="text-emerald-700 font-extrabold flex items-center gap-1">
                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                Wajah Terdaftar ✓
                              </span>
                              <span className="text-[10px] text-slate-400 block font-semibold">128 descriptor tersimpan</span>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <span className="text-rose-700 font-extrabold flex items-center gap-1">
                                <AlertTriangle className="w-4 h-4 text-rose-500" />
                                Belum Terdaftar
                              </span>
                              <span className="text-[10px] text-slate-400 block font-semibold">Perlu daftar ulang wajah</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-center">
                          {isArchived ? (
                            <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-100 text-amber-700 border border-amber-200">
                              Diarsipkan
                            </span>
                          ) : (
                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                              t.is_active 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                : "bg-rose-50 text-rose-700 border-rose-100"
                            }`}>
                              {t.is_active ? "Aktif" : "Nonaktif"}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-center overflow-visible">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditModal(t)}
                              className="text-xs font-bold px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm border border-slate-200"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit Guru</span>
                            </button>

                            {/* Dropdown Menu Trigger */}
                            <div className="relative">
                              <button
                                onClick={() => setActiveDropdownUid(activeDropdownUid === t.uid ? null : t.uid)}
                                className="p-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer shadow-sm"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {activeDropdownUid === t.uid && (
                                <div 
                                  ref={dropdownRef}
                                  className="absolute right-0 top-full mt-1.5 bg-white border border-slate-150 rounded-xl shadow-xl py-1.5 w-48 z-[100] font-sans text-xs text-left"
                                >
                                  {isArchived ? (
                                    <button
                                      onClick={() => handleRestoreTeacher(t)}
                                      className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-emerald-600 font-bold flex items-center gap-2"
                                    >
                                      <UserCheck className="w-4 h-4" />
                                      <span>Pulihkan Guru</span>
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        onClick={() => handleToggleStatus(t.uid, t.is_active)}
                                        className={`w-full text-left px-4 py-2.5 hover:bg-slate-50 font-bold flex items-center gap-2 ${
                                          t.is_active ? "text-amber-600" : "text-emerald-600"
                                        }`}
                                      >
                                        {t.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                                        <span>{t.is_active ? "Nonaktifkan Guru" : "Aktifkan Guru"}</span>
                                      </button>
                                      <button
                                        onClick={() => handleArchiveTeacher(t)}
                                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-amber-600 font-bold flex items-center gap-2"
                                      >
                                        <Archive className="w-4 h-4" />
                                        <span>Arsipkan Guru</span>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    onClick={() => {
                                      setActiveDropdownUid(null);
                                      setDeleteModal({
                                        show: true,
                                        teacher: t,
                                        typedConfirm: "",
                                        understandCheckbox: false
                                      });
                                    }}
                                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-red-600 font-bold flex items-center gap-2 border-t border-slate-50 mt-1.5"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Hapus Permanen</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

      </div>

      {/* ════════════ TEACHER PROFILE DRAWER ════════════ */}
      {selectedTeacher && (
        <TeacherProfileDrawer
          teacher={selectedTeacher}
          onClose={() => setSelectedTeacher(null)}
          isAdminManagement={true}
          onEditTeacher={(t) => {
            setSelectedTeacher(null);
            openEditModal(t);
          }}
          onReEnrollFace={(t) => {
            setSelectedTeacher(null);
            openEditModal(t);
            // Open face verification enrollment uploader uploader directly
            setIsChangingFace(true);
          }}
          onToggleActive={(t) => {
            handleToggleStatus(t.uid, t.is_active);
          }}
          onArchiveTeacher={(t) => {
            handleArchiveTeacher(t);
          }}
          onRestoreTeacher={(t) => {
            handleRestoreTeacher(t);
          }}
          onDeletePermanent={(t) => {
            setSelectedTeacher(null);
            setDeleteModal({
              show: true,
              teacher: t,
              typedConfirm: "",
              understandCheckbox: false
            });
          }}
        />
      )}

      {/* ════════════ REGISTER TEACHER MODAL ════════════ */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-gold-accent max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out]" id="register_teacher_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
              <h3 className="text-base font-extrabold text-primary-navy">Daftarkan Bapak/Ibu Guru</h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-650 text-xl font-bold font-sans cursor-pointer leading-none"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4" id="register_teacher_form">
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-[10px] text-slate-500 font-semibold leading-relaxed">
                ℹ️ Tambahkan guru baru dan daftarkan wajah untuk absensi. Pastikan email unik dan password minimal 6 karakter.
              </div>
              
              {/* Biodata Row items */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Nama Lengkap Guru</label>
                  <input
                    type="text"
                    value={newFullName}
                    placeholder="Contoh: Ustadzah Fatimah, S.Pd."
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold"
                    id="new_full_name_input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Email Sekolah</label>
                    <input
                      type="email"
                      value={newEmail}
                      placeholder="fatimah@alkarim.sch.id"
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold"
                      id="new_email_input"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">No. HP / Whatsapp</label>
                    <input
                      type="tel"
                      value={newPhone}
                      placeholder="0812345678"
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-mono text-xs text-slate-805 font-bold"
                      id="new_phone_input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Divisi / Unit Guru</label>
                    <select
                      value={newDivision}
                      onChange={(e) => setNewDivision(e.target.value as any)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold cursor-pointer"
                      id="new_division_select"
                    >
                      <option value="tk">Masa TK (Kindergarten)</option>
                      <option value="sd">Unit SD (Primary school)</option>
                      <option value="smp">Unit SMP (Junior high)</option>
                      <option value="sma">Unit SMA (Senior high)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Password Akun Guru</label>
                    <input
                      type="password"
                      value={newPassword}
                      placeholder="Minimal 6 karakter"
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold"
                      id="new_password_input"
                    />
                  </div>
                </div>
              </div>

              {/* Robust FACE AI ENROLLMENT SYSTEM */}
              <FaceEnrollmentUploader
                onVerified={(desc, file) => {
                  setFaceDescriptor(desc);
                  setFacePhotoFile(file);
                  setFaceVerified(true);
                }}
                onValidationChange={(isValid) => {
                  if (!isValid) {
                    setFaceVerified(false);
                  }
                }}
              />

              {/* SAVE TEACHER ACTION TRIGGER */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={savingTeacher}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl uppercase transition-all border border-slate-200 disabled:opacity-50 text-center cursor-pointer"
                >
                  Batal
                </button>
                
                <button
                  type="button"
                  onClick={handleCreateTeacher}
                  disabled={
                    !newFullName ||
                    !newEmail ||
                    !newPhone ||
                    !newPassword ||
                    !facePhotoFile ||
                    !faceDescriptor ||
                    faceDescriptor.length !== 128 ||
                    !faceVerified ||
                    savingTeacher
                  }
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl uppercase transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-40 text-center cursor-pointer tracking-widest"
                  id="save-new-guru-btn"
                >
                  {savingTeacher ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin text-white" />
                      <span>MENYIMPAN...</span>
                    </>
                  ) : (
                    <span>Simpan Guru</span>
                  )}
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ════════════ EDIT TEACHER MODAL ════════════ */}
      {showEditModal && editingTeacher && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-[#0B2A5B] max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out]" id="edit_teacher_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
              <h3 className="text-base font-bold text-primary-navy">Ubah Data Bapak/Ibu Guru</h3>
              <button 
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-slate-650 text-xl font-bold font-sans cursor-pointer leading-none"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4" id="edit_teacher_form">
              {/* Biodata Row items */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Nama Lengkap Guru</label>
                  <input
                    type="text"
                    value={editFullName}
                    placeholder="Contoh: Ustadzah Fatimah, S.Pd."
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold"
                    id="edit_full_name_input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Email Sekolah (Kredensial Login)</label>
                    <input
                      type="email"
                      value={editingTeacher.email}
                      disabled
                      className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-sans text-slate-400 cursor-not-allowed font-bold"
                      id="edit_email_input"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">No. HP / Whatsapp</label>
                    <input
                      type="tel"
                      value={editPhone}
                      placeholder="0812345678"
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-mono text-xs text-slate-805 font-bold"
                      id="edit_phone_input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Divisi / Unit Guru</label>
                  <select
                    value={editDivision}
                    onChange={(e) => setEditDivision(e.target.value as any)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs font-sans text-slate-805 font-bold cursor-pointer"
                    id="edit_division_select"
                  >
                    <option value="tk">Masa TK (Kindergarten)</option>
                    <option value="sd">Unit SD (Primary school)</option>
                    <option value="smp">Unit SMP (Junior high)</option>
                    <option value="sma">Unit SMA (Senior high)</option>
                  </select>
                </div>
              </div>

              {/* Face Biometric profile */}
              <div className="space-y-3 border-t border-slate-100 pt-3">
                {!isChangingFace ? (
                  <div className="border border-slate-150 p-4 rounded-xl bg-[#FAF9F5] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TeacherAvatar 
                        photoUrl={editingTeacher.photo_url} 
                        name={editingTeacher.full_name} 
                        size={56} 
                        className="border border-slate-200 shadow-sm flex-shrink-0" 
                      />
                      <div>
                        <p className="text-xs font-bold text-primary-navy">Biometrik Wajah Aktif</p>
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold mt-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Terdaftar ✓ (128 f)
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsChangingFace(true);
                        setEditFaceVerified(false);
                        setEditFaceDescriptor(null);
                        setEditFacePhotoFile(null);
                      }}
                      className="text-xs px-3.5 py-2 font-bold rounded-xl border border-slate-250 text-[#0B2A5B] hover:bg-slate-50 transition-all cursor-pointer bg-white shadow-sm"
                    >
                      Ganti Foto Wajah
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Enrollment Biometrik Wajah Baru</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsChangingFace(false);
                          setEditFaceVerified(true);
                          setEditFaceDescriptor(editingTeacher.face_descriptor || null);
                          setEditFacePhotoFile(null);
                        }}
                        className="text-xs font-bold text-[#0B2A5B] hover:underline cursor-pointer"
                      >
                        Batal Ganti
                      </button>
                    </div>

                    <FaceEnrollmentUploader
                      isEditMode={true}
                      onVerified={(desc, file) => {
                        setEditFaceDescriptor(desc);
                        setEditFacePhotoFile(file);
                        setEditFaceVerified(true);
                      }}
                      onValidationChange={(isValid) => {
                        if (!isValid) {
                          setEditFaceVerified(false);
                        }
                      }}
                    />
                  </div>
                )}
              </div>

              {/* ACTIONS */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  disabled={updatingTeacher}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl uppercase transition-all border border-slate-200 disabled:opacity-50 text-center cursor-pointer"
                >
                  Batal
                </button>
                
                <button
                  type="button"
                  onClick={handleUpdateTeacher}
                  disabled={
                    !editFullName ||
                    !editPhone ||
                    !editFaceDescriptor ||
                    editFaceDescriptor.length !== 128 ||
                    !editFaceVerified ||
                    updatingTeacher
                  }
                  className="py-3 bg-primary-navy hover:bg-primary-navy/95 text-white text-xs font-bold rounded-xl uppercase transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-40 text-center cursor-pointer tracking-widest"
                  id="save-edit-guru-btn"
                >
                  {updatingTeacher ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin text-white" />
                      <span>MENYIMPAN...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ════════════ SAFE PERMANENT DELETE WARNING MODAL ════════════ */}
      {deleteModal?.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border-t-8 border-red-600 animate-[scaleIn_0.2s_ease-out]" id="permanent_delete_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-extrabold text-red-600 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Hapus Permanen Guru?
              </h3>
              <button 
                onClick={() => setDeleteModal(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold leading-none cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-550 leading-relaxed bg-red-50/50 p-3 rounded-2xl border border-red-100 font-semibold">
                ⚠️ <strong>Tindakan ini berisiko memengaruhi data akun guru.</strong> Untuk keamanan laporan, sistem disarankan mengarsipkan guru, bukan menghapus permanen.
              </p>

              {/* Target info card */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex items-center gap-3">
                <TeacherAvatar photoUrl={deleteModal.teacher.photo_url} name={deleteModal.teacher.full_name} size={44} className="border" />
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">Guru Target</span>
                  <span className="text-xs font-black text-slate-800 block leading-none mt-0.5">{deleteModal.teacher.full_name}</span>
                  <span className="text-[10px] text-slate-450 block font-sans font-semibold mt-1">{deleteModal.teacher.email} · {deleteModal.teacher.division?.toUpperCase() || "SD"}</span>
                </div>
              </div>

              {/* Name verification input */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Ketik nama lengkap guru untuk melanjutkan:</label>
                <input
                  type="text"
                  placeholder={`Ketik: ${deleteModal.teacher.full_name}`}
                  value={deleteModal.typedConfirm}
                  onChange={(e) => setDeleteModal({ ...deleteModal, typedConfirm: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/10 text-xs font-bold text-slate-800"
                />
              </div>

              {/* Checkbox */}
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={deleteModal.understandCheckbox}
                  onChange={(e) => setDeleteModal({ ...deleteModal, understandCheckbox: e.target.checked })}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                />
                <span className="text-[11px] font-bold text-slate-600 leading-normal">
                  Saya memahami bahwa tindakan ini tidak dapat dibatalkan.
                </span>
              </label>

              {/* Delete action */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteModal(null)}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-650 text-xs font-bold rounded-xl transition-all border cursor-pointer border-slate-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    deleteModal.typedConfirm.trim() !== deleteModal.teacher.full_name ||
                    !deleteModal.understandCheckbox ||
                    savingTeacher
                  }
                  onClick={() => {
                    setConfirmModal({
                      show: true,
                      title: "Hapus Permanen Akun Auth",
                      message: "Penghapusan permanen akun Auth membutuhkan Cloud Functions. Guru akan diarsipkan sebagai alternatif aman. Lanjutkan?",
                      onConfirm: () => executeSafeDelete(deleteModal.teacher.uid)
                    });
                  }}
                  className="py-3 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  {savingTeacher ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Hapus Permanen</span>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ════════════ MOBILE BOTTOM FIXED NAVBAR ════════════ */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_20px_rgba(11,42,91,0.04)] px-6 py-2 flex justify-around max-w-md mx-auto rounded-t-2xl z-45 md:hidden">
        <button 
          onClick={() => router.push("/admin/dashboard")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-slate-400" />
          </div>
          <span>Beranda</span>
        </button>
        <button 
          onClick={() => router.push("/admin/rekap")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-400 hover:text-slate-650 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full flex items-center justify-center">
            <BarChart className="w-5 h-5 text-slate-400" />
          </div>
          <span>Rekap</span>
        </button>
        <button 
          onClick={() => router.push("/admin/guru")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-primary-navy cursor-pointer"
        >
          <div className="w-9 h-9 bg-gold-accent/15 rounded-full flex items-center justify-center text-gold-accent">
            <Users className="w-5 h-5" />
          </div>
          <span>Guru</span>
        </button>
      </nav>

      {/* ════════════ CONFIRM MODAL ════════════ */}
      {confirmModal?.show && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-[scaleIn_0.2s_ease-out]">
            <h3 className="text-sm font-extrabold text-slate-805 mb-2">{confirmModal.title}</h3>
            <p className="text-xs text-slate-500 mb-6 font-semibold leading-relaxed font-sans">{confirmModal.message}</p>
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button 
                onClick={async () => { 
                  const fn = confirmModal.onConfirm; 
                  setConfirmModal(null); 
                  await fn(); 
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-navy text-white cursor-pointer shadow-md hover:bg-primary-navy/90"
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ ALERT MODAL ════════════ */}
      {alertModal?.show && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-[scaleIn_0.2s_ease-out]">
            <h3 className="text-sm font-extrabold text-slate-805 mb-2">{alertModal.title}</h3>
            <p className="text-xs text-slate-505 mb-6 font-semibold leading-relaxed font-sans">{alertModal.message}</p>
            <div className="flex justify-end">
              <button 
                onClick={() => setAlertModal(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-navy text-white cursor-pointer shadow-md hover:bg-primary-navy/90"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
