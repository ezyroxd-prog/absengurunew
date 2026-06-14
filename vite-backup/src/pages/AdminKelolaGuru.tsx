import React, { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useRouter } from "../hooks/useRouter";
import { getAllTeachers, toggleUserActive, saveUserProfile } from "../services/dataService";
import { SchoolLogo } from "../components/SchoolLogo";
import { FaceEnrollmentUploader } from "../components/admin/FaceEnrollmentUploader";
import { createTeacherUser, updateTeacherFaceData } from "../services/userService";
import { uploadTeacherFacePhoto } from "../services/storageService";
import { isConfigured } from "../services/firebase";
import { loadFaceApiModels } from "../services/faceRecognitionService";
import { UserProfile } from "../types";
import { 
  Users, 
  Plus, 
  Loader2, 
  UserCheck, 
  UserX, 
  LogOut, 
  CheckCircle, 
  AlertTriangle,
  ClipboardList,
  BarChart,
  Search,
  Phone,
  Mail,
  ShieldCheck,
  Pencil
} from "lucide-react";

export const AdminKelolaGuru: React.FC = () => {
  const { logout } = useAuth();
  const { navigate } = useRouter();

  // Core list of teachers
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");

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
      const data = await getAllTeachers();
      setTeachers(data);
    } catch (e) {
      console.error("Gagal memuat daftar guru:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTeachersData();
    
    const checkModels = async () => {
      try {
        await loadFaceApiModels();
      } catch (e) {
        console.warn("Face AI model loading in background failed:", e);
      }
    };
    checkModels();
  }, []);

  const handleToggleStatus = (uid: string, currentStatus: boolean) => {
    setConfirmModal({
      show: true,
      title: `${currentStatus ? "Menonaktifkan" : "Mengaktifkan"} Akun Guru`,
      message: `Apakah Anda yakin ingin ${currentStatus ? "menonaktifkan" : "mengaktifkan"} akun guru ini?`,
      onConfirm: async () => {
        try {
          await toggleUserActive(uid, !currentStatus);
          await loadAllTeachersData();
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

  const openEditModal = (t: UserProfile) => {
    setEditingTeacher(t);
    setEditFullName(t.full_name);
    setEditPhone(t.phone || "");
    setEditDivision(t.division || "sd");
    setEditFaceDescriptor(t.face_descriptor || null);
    setEditFacePhotoFile(null);
    setEditFaceVerified(!!t.face_descriptor);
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
      // 1. Generate unique teacher UID (matches Firebase rules requirement)
      const uid = isConfigured 
        ? `guru_fb_${Math.random().toString(36).substring(2, 9)}`
        : `guru_${Date.now()}`;

      // 2. Upload photo to Storage (or fallback standard base64 url block)
      let photoUrl = "";
      if (isConfigured) {
        try {
          photoUrl = await uploadTeacherFacePhoto(uid, facePhotoFile);
        } catch (err) {
          throw new Error("Gagal mengunggah foto wajah.");
        }
      } else {
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(facePhotoFile);
        });
        photoUrl = await base64Promise;
      }

      // 3. Save into directory using unified services (this also runs model validates)
      await createTeacherUser(
        newFullName,
        newEmail,
        newPhone,
        faceDescriptor,
        photoUrl,
        uid,
        newPassword,
        newDivision
      );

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

      // If user replaced biometric details with "Ganti Foto Wajah" uploader
      if (isChangingFace && editFacePhotoFile && editFaceDescriptor) {
        if (isConfigured) {
          try {
            finalPhotoUrl = await uploadTeacherFacePhoto(editingTeacher.uid, editFacePhotoFile);
          } catch (err) {
            throw new Error("Gagal mengunggah foto wajah.");
          }
        } else {
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve) => {
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(editFacePhotoFile);
          });
          finalPhotoUrl = await base64Promise;
        }

        // Write descriptor and url safely
        await updateTeacherFaceData(editingTeacher.uid, editFaceDescriptor, finalPhotoUrl);
      }

      const div = editDivision || "sd";
      const labelMap = { tk: "TK", sd: "SD", smp: "SMP", sma: "SMA" };
      const locMap = {
        tk: "TK Sekolah Alam Al-Karim",
        sd: "SD Sekolah Alam Al-Karim",
        smp: "SMP Sekolah Alam Al-Karim",
        sma: "SMA Sekolah Alam Al-Karim"
      };

      // Save other bio fields
      const updatedProfile: UserProfile = {
        ...editingTeacher,
        full_name: editFullName,
        phone: editPhone,
        face_descriptor: editFaceDescriptor,
        photo_url: finalPhotoUrl,
        division: div,
        division_label: labelMap[div],
        division_location_name: locMap[div],
        updated_at: new Date().toISOString()
      };

      await saveUserProfile(updatedProfile);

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

  const filteredTeachers = teachers.filter(t => 
    t.full_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background-cream pb-24 md:pb-12 font-sans">
      
      {/* Admin Navbar styled in Sleek Interface brand */}
      <header className="w-full max-w-7xl mx-auto bg-primary-navy text-white px-6 py-4 flex items-center justify-between shadow-lg sticky top-0 z-40 rounded-b-3xl">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 bg-gold-accent rounded-full flex items-center justify-center p-1.5 shadow-md">
            <SchoolLogo size={36} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white leading-none">AbsenGuru Admin</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-1">Sekolah Alam Al-Karim</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Quick links representation for desktop width */}
          <div className="hidden md:flex items-center space-x-3 text-xs font-bold uppercase tracking-widest">
            <button onClick={() => navigate("/admin/dashboard")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><ClipboardList className="w-4 h-4 text-white/60" /> Dashboard</button>
            <button onClick={() => navigate("/admin/rekap")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><BarChart className="w-4 h-4 text-white/60" /> Rekap</button>
            <button onClick={() => navigate("/admin/guru")} className="text-white bg-white/10 px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm border border-white/10"><Users className="w-4 h-4 text-gold-accent" /> Kelola Guru</button>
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
        
        {/* Title bar and triggers */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">Ketenagaan / Kelola Guru</h2>
            <p className="text-xs text-slate-500 mt-0.5">Daftarkan akun guru baru dan aktivasi/nonaktifkan status.</p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="py-3 px-4 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl shadow-level1 flex items-center gap-1.5 cursor-pointer uppercase tracking-wider"
            id="open-add-guru-modal-btn"
          >
            <Plus className="w-4 h-4 text-gold-accent" />
            <span>Daftar Guru</span>
          </button>
        </div>

        {/* Toolbar Filter search */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center" id="search-guru-toolbar">
          <div className="relative w-full max-w-sm">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="Cari guru berdasarkan nama..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary-navy text-xs transition-all font-sans text-slate-800"
            />
          </div>
        </div>

        {/* LOADING REKAP TABLE CARDS */}
        {loading ? (
          <div className="w-full bg-white rounded-2xl p-12 shadow-sm border border-slate-100 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary-navy" />
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="w-full bg-white rounded-2xl p-12 shadow-sm border border-dashed border-slate-200 text-center flex flex-col items-center justify-center">
            <Users className="w-12 h-12 text-slate-300 mb-3" />
            <h5 className="text-sm font-bold text-primary-navy">Guru Tidak Ditemukan</h5>
            <p className="text-xs text-slate-400 mt-1">Coba sesuaikan kata pencarian Anda.</p>
          </div>
        ) : (
          <>
            {/* MOBILE ONLY ACORDION LISTS */}
            <div className="space-y-4 md:hidden" id="mobile-guru-cards-deck">
              {filteredTeachers.map(t => (
                <div key={t.uid} className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm flex flex-col space-y-3">
                  <div className="flex items-center gap-3">
                    {t.photo_url ? (
                      <img src={t.photo_url} alt="Profile" referrerPolicy="no-referrer" className="w-12 h-12 rounded-full object-cover border border-slate-150" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center font-bold text-primary-navy text-sm font-sans">{t.full_name?.charAt(0)}</div>
                    )}
                    
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs font-bold text-primary-navy">{t.full_name}</h4>
                        <span className="px-1.5 py-0.5 bg-gold-accent/10 border border-gold-accent/20 rounded text-[8px] font-bold text-gold-accent uppercase">
                          Divisi: {t.division_label || (t.division ? t.division.toUpperCase() : "SD")}
                        </span>
                      </div>
                      <div className="space-y-0.5 mt-1 text-[10px] text-slate-500 font-sans">
                        <p className="flex items-center gap-1"><Mail className="w-3 h-3 text-slate-400" /> {t.email}</p>
                        <p className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" /> {t.phone || "-"}</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className={`px-2.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                      t.is_active ? "bg-green-success/15 text-green-success" : "bg-red-danger/15 text-red-danger"
                    }`}>
                      {t.is_active ? "Aktif" : "Non-aktif"}
                    </span>

                    <div className="flex gap-2">
                       <button
                        onClick={() => openEditModal(t)}
                        className="text-[10px] font-bold px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleToggleStatus(t.uid, t.is_active)}
                        className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          t.is_active 
                            ? "bg-red-danger/10 text-red-danger hover:bg-red-danger/15" 
                            : "bg-green-success/10 text-green-success hover:bg-green-success/15"
                        }`}
                      >
                        {t.is_active ? "Deaktivasi" : "Aktivasi"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* DESKTOP TABLE VIEW */}
            <div className="hidden md:block bg-white rounded-2xl shadow-level1 border border-slate-100 overflow-hidden" id="desktop-guru-table">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#FAF9F5] border-b border-slate-100">
                  <tr className="text-xs uppercase text-slate-400 font-extrabold tracking-wider">
                    <th className="py-4 px-5">Bapak/Ibu Guru</th>
                    <th className="py-4 px-5">Kontak</th>
                    <th className="py-4 px-5">Biometrik Wajah</th>
                    <th className="py-4 px-5 text-center">Status Akun</th>
                    <th className="py-4 px-5 text-center">Aksi Operasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                  {filteredTeachers.map(t => (
                    <tr key={t.uid} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          {t.photo_url ? (
                            <img src={t.photo_url} alt="Profile" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-100 font-black flex items-center justify-center text-primary-navy">{t.full_name?.charAt(0)}</div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-extrabold text-primary-navy">{t.full_name}</p>
                              <span className="px-1.5 py-0.5 bg-primary-navy/5 border border-primary-navy/10 rounded text-[9px] font-bold text-primary-navy uppercase">
                                Divisi: {t.division_label || (t.division ? t.division.toUpperCase() : "SD")}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-sans">{t.uid}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 space-y-0.5">
                        <p className="flex items-center gap-1 font-sans"><Mail className="w-3.5 h-3.5 text-slate-350" /> {t.email}</p>
                        <p className="flex items-center gap-1 font-mono text-[11px]"><Phone className="w-3.5 h-3.5 text-slate-350" /> {t.phone || "-"}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        {t.face_descriptor ? (
                          <span className="text-green-success font-semibold flex items-center gap-1">
                            <ShieldCheck className="w-4 h-4 text-green-success" />
                            Terdaftar ✓ (128 f)
                          </span>
                        ) : (
                          <span className="text-red-danger font-medium">Belum terunggah</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                          t.is_active ? "bg-green-success/15 text-green-success" : "bg-red-danger/15 text-red-danger"
                        }`}>
                          {t.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openEditModal(t)}
                            className="text-xs font-bold px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit Guru
                          </button>
                          <button
                            onClick={() => handleToggleStatus(t.uid, t.is_active)}
                            className={`text-xs font-bold px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                              t.is_active 
                                ? "bg-red-danger/10 text-red-danger hover:bg-red-danger/15" 
                                : "bg-green-success/10 text-green-success hover:bg-green-success/15"
                            }`}
                          >
                            {t.is_active ? "Nonaktifkan Guru" : "Aktifkan Guru"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

      </div>

      {/* NEW DISCOVERY REGISTER TEACHER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-gold-accent animate-[scaleIn_0.20s_ease-out] max-h-[90vh] overflow-y-auto" id="register_teacher_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-primary-navy">Daftarkan Bapak/Ibu Guru</h3>
              <button 
                onClick={() => {
                  setShowAddModal(false);
                }}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold font-sans cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4" id="register_teacher_form">
              
              {/* Biodata Row items */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap Guru</label>
                  <input
                    type="text"
                    value={newFullName}
                    placeholder="Contoh: Ustadzah Fatimah, S.Pd."
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
                    id="new_full_name_input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email Sekolah</label>
                    <input
                      type="email"
                      value={newEmail}
                      placeholder="fatimah@alkarim.sch.id"
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
                      id="new_email_input"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. HP / Whatsapp</label>
                    <input
                      type="tel"
                      value={newPhone}
                      placeholder="0812345678"
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-mono text-xs text-slate-800"
                      id="new_phone_input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Divisi / Unit Guru</label>
                    <select
                      value={newDivision}
                      onChange={(e) => setNewDivision(e.target.value as any)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
                      id="new_division_select"
                    >
                      <option value="tk">Masa TK (Kindergarten)</option>
                      <option value="sd">Unit SD (Primary school)</option>
                      <option value="smp">Unit SMP (Junior high)</option>
                      <option value="sma">Unit SMA (Senior high)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Password Akun Guru</label>
                    <input
                      type="password"
                      value={newPassword}
                      placeholder="Masukkan minimal 6 karakter"
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
                      id="new_password_input"
                    />
                  </div>
                </div>
              </div>

              {/* INTEGRATED ROBUST FACE AI ENROLLMENT SYSTEM */}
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
                  onClick={() => {
                    setShowAddModal(false);
                  }}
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
                  className="py-3 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl uppercase transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-40 text-center cursor-pointer tracking-wider"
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

      {/* EDIT TEACHER MODAL WITH FACE RE-VERIFICATION */}
      {showEditModal && editingTeacher && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-[#0B2A5B] animate-[scaleIn_0.20s_ease-out] max-h-[90vh] overflow-y-auto" id="edit_teacher_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-primary-navy">Ubah Data Bapak/Ibu Guru</h3>
              <button 
                onClick={() => {
                  setShowEditModal(false);
                }}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold font-sans cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4" id="edit_teacher_form">
              {/* Biodata Row items */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap Guru</label>
                  <input
                    type="text"
                    value={editFullName}
                    placeholder="Contoh: Ustadzah Fatimah, S.Pd."
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
                    id="edit_full_name_input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email Sekolah (Kredensial Login)</label>
                    <input
                      type="email"
                      value={editingTeacher.email}
                      disabled
                      className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-sans text-slate-400 cursor-not-allowed"
                      id="edit_email_input"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. HP / Whatsapp</label>
                    <input
                      type="tel"
                      value={editPhone}
                      placeholder="0812345678"
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-mono text-xs text-slate-800"
                      id="edit_phone_input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Divisi / Unit Guru</label>
                  <select
                    value={editDivision}
                    onChange={(e) => setEditDivision(e.target.value as any)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-xs font-sans text-slate-800"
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
              <div className="space-y-3">
                {!isChangingFace ? (
                  <div className="border border-slate-100 p-4 rounded-xl bg-[#FAF9F5] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {editingTeacher.photo_url ? (
                        <img 
                          src={editingTeacher.photo_url} 
                          alt="Face profile" 
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200" 
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-slate-150 flex items-center justify-center font-extrabold text-[#0B2A5B]">
                          {editingTeacher.full_name?.charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-primary-navy">Biometrik Wajah Aktif</p>
                        <span className="inline-flex items-center gap-1 text-[10px] text-green-success font-semibold mt-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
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
                      className="text-xs px-3.5 py-2 font-bold rounded-lg border border-slate-200 text-[#0B2A5B] hover:bg-slate-50 transition-all cursor-pointer bg-white shadow-sm"
                    >
                      Ganti Foto Wajah
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Enrollment Biometrik Wajah Baru</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsChangingFace(false);
                          setEditFaceVerified(true);
                          setEditFaceDescriptor(editingTeacher.face_descriptor || null);
                          setEditFacePhotoFile(null);
                        }}
                        className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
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
                  onClick={() => {
                    setShowEditModal(false);
                  }}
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
                  className="py-3 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl uppercase transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-40 text-center cursor-pointer tracking-wider"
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

      {/* MOBILE DESKTOP FIXED BOTTOM NAVBAR */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2.5 flex justify-around max-w-md mx-auto rounded-t-2xl z-40 md:hidden">
        <button 
          onClick={() => navigate("/admin/dashboard")}
          className="flex flex-col items-center gap-1 text-[11px] font-semibold transition-all text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <div className="w-10 h-10 bg-transparent rounded-full flex items-center justify-center text-slate-400">
            <ClipboardList className="w-5 h-5" />
          </div>
          <span>Beranda</span>
        </button>
        <button 
          onClick={() => navigate("/admin/rekap")}
          className="flex flex-col items-center gap-1 text-[11px] font-semibold transition-all text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <div className="w-10 h-10 bg-transparent rounded-full flex items-center justify-center text-slate-400">
            <BarChart className="w-5 h-5" />
          </div>
          <span>Rekap</span>
        </button>
        <button 
          onClick={() => navigate("/admin/guru")}
          className="flex flex-col items-center gap-1 text-[11px] font-bold transition-all text-primary-navy cursor-pointer"
        >
          <div className="w-10 h-10 bg-gold-accent/15 rounded-full flex items-center justify-center text-gold-accent">
            <Users className="w-5 h-5" />
          </div>
          <span>Guru</span>
        </button>
      </nav>

      {/* Confirmation Modal */}
      {confirmModal && confirmModal.show && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm transition-all duration-300">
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
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm transition-all duration-300">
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

    </div>
  );
};
