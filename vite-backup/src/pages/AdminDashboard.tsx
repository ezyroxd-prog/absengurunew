import React, { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useRouter } from "../hooks/useRouter";
import { 
  getDailyAttendanceWithAbsencePadding, 
  adminModifyAttendance, 
  getAllTeachers 
} from "../services/dataService";
import { SchoolLogo } from "../components/SchoolLogo";
import { getIndonesianFullDate, getJakartaDateString } from "../utils/dateUtils";
import { exportToCSV, CSVExportRow } from "../utils/csvUtils";
import { AttendanceRecord, AttendanceStatus, UserProfile } from "../types";
import { 
  Calendar, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  Edit3, 
  Download, 
  LogOut, 
  Loader2, 
  FileText, 
  BarChart, 
  UserCheck, 
  Search, 
  Plus, 
  ChevronRight,
  ClipboardList
} from "lucide-react";

export const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();

  // Selected date filter (default is Jakarta Today date)
  const [selectedDate, setSelectedDate] = useState<string>(getJakartaDateString());

  // Data states
  const [teachers, setTeachers] = useState<UserProfile[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Stats
  const [stats, setStats] = useState({
    hadir: 0,
    terlambat: 0,
    tidakHadir: 0
  });

  // Modal State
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

  const [savingEdit, setSavingEdit] = useState<boolean>(false);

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

  // Fetch core attendance records
  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const { teachers: activeTeachers, records } = await getDailyAttendanceWithAbsencePadding(selectedDate);
      setTeachers(activeTeachers);
      setAttendanceRecords(records);

      // Compute statistics
      let hCount = 0;
      let tCount = 0;
      let aCount = 0;

      activeTeachers.forEach(teacher => {
        const rec = records.find(r => r.uid === teacher.uid);
        if (rec) {
          if (rec.status === "tepat_waktu") hCount++;
          else if (rec.status === "terlambat") tCount++;
          else if (rec.status === "tidak_hadir") aCount++;
        } else {
          // If past date and no record found, it is padded as absent
          aCount++;
        }
      });

      setStats({
        hadir: hCount,
        terlambat: tCount,
        tidakHadir: aCount
      });

    } catch (e) {
      console.error("Gagal memuat rekam admin dashboard harian:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [selectedDate]);

  // Trigger Edit modal prep
  const handleOpenEdit = (teacher: UserProfile, record?: AttendanceRecord) => {
    const recordId = record?.id || `att_${teacher.uid}_${selectedDate}`;
    setEditModal({
      show: true,
      recordId,
      uid: teacher.uid,
      namaGuru: teacher.full_name,
      tanggal: selectedDate,
      status: record?.status || "tidak_hadir",
      checkInTime: record?.check_in_time || "",
      checkOutTime: record?.check_out_time || "",
      notes: record?.notes || ""
    });
  };

  // Submit adjustment edits
  const handleSaveEdit = async () => {
    if (!editModal) return;
    setSavingEdit(true);
    try {
      await adminModifyAttendance(
        editModal.recordId,
        editModal.uid,
        editModal.tanggal,
        editModal.status,
        editModal.checkInTime,
        editModal.checkOutTime,
        editModal.notes
      );
      setEditModal(null);
      await loadDashboardData();
    } catch (e) {
      console.error("Gagal menyimpan rekam manual status:", e);
      setAlertModal({
        show: true,
        title: "Gagal",
        message: "Gagal melakukan perubahan status."
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Trigger CSV Download for daily log list representation
  const handleExportCSV = () => {
    const csvRows: CSVExportRow[] = teachers.map(teacher => {
      const rec = attendanceRecords.find(r => r.uid === teacher.uid);
      return {
        namaGuru: teacher.full_name,
        email: teacher.email,
        tanggal: selectedDate,
        jamMasuk: rec?.check_in_time || "-",
        jamKeluar: rec?.check_out_time || "-",
        status: rec?.status === "tepat_waktu" ? "Tepat Waktu" :
                rec?.status === "terlambat" ? "Terlambat" :
                rec?.status === "izin" ? "Izin" :
                rec?.status === "sakit" ? "Sakit" : "Tidak Hadir",
        wajah: rec?.face_verified_in ? "Terverifikasi" : "-",
        lokasi: rec?.is_within_area ? "Valid" : "-",
        catatanAdmin: rec?.notes || ""
      };
    });

    exportToCSV(`Absensi-Harian-${selectedDate}`, csvRows);
  };

  const handleLogoutAction = () => {
    setConfirmModal({
      show: true,
      title: "Keluar dari Dashboard Admin",
      message: "Apakah Anda yakin ingin keluar dari dashboard Admin?",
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
            <button onClick={() => navigate("/admin/dashboard")} className="text-white bg-white/10 px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm border border-white/10"><ClipboardList className="w-4 h-4 text-gold-accent" /> Dashboard</button>
            <button onClick={() => navigate("/admin/rekap")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><BarChart className="w-4 h-4 text-white/60" /> Rekap</button>
            <button onClick={() => navigate("/admin/guru")} className="text-white/80 hover:text-white hover:bg-white/5 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"><Users className="w-4 h-4 text-white/60" /> Kelola Guru</button>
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

      {/* Main Content Dashboard */}
      <div className="w-full max-w-7xl mx-auto px-5 mt-6 space-y-6">
        
        {/* Header summary display and date picker */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-primary-navy tracking-tight">Monitoring Absensi Harian</h2>
            <p className="text-xs text-slate-500 mt-0.5">Pantau status masuk-keluar seluruh guru secara real-time.</p>
          </div>

          {/* Date Picker trigger */}
          <div className="flex items-center gap-2 bg-white rounded-xl p-2.5 shadow-sm border border-slate-100">
            <Calendar className="w-4 h-4 text-gold-accent" />
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent cursor-pointer font-sans"
            />
          </div>
        </div>

        {/* Big Summary Stats Deck */}
        <div className="grid grid-cols-3 gap-4" id="admin-summary-stats-deck">
          
          <div className="bg-white rounded-2xl p-4 border-b-4 border-green-success shadow-level1 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black text-green-success md:text-3xl font-sans">{stats.hadir}</span>
            <span className="text-[10px] md:text-xs font-extrabold text-slate-500 uppercase tracking-widest mt-1">Hadir Tepat</span>
          </div>

          <div className="bg-white rounded-2xl p-4 border-b-4 border-yellow-warning shadow-level1 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black text-yellow-warning md:text-3xl font-sans">{stats.terlambat}</span>
            <span className="text-[10px] md:text-xs font-extrabold text-slate-500 uppercase tracking-widest mt-1">Terlambat</span>
          </div>

          <div className="bg-white rounded-2xl p-4 border-b-4 border-red-danger shadow-level1 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black text-red-danger md:text-3xl font-sans">{stats.tidakHadir}</span>
            <span className="text-[10px] md:text-xs font-extrabold text-slate-500 uppercase tracking-widest mt-1">Tidak Hadir</span>
          </div>

        </div>

        {/* Table & List Operations toolbar */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between" id="admin_table_toolbar">
          <div className="text-xs font-bold text-slate-700">
            Daftar Kehadiran: <span className="font-sans text-slate-500">{getIndonesianFullDate(new Date(selectedDate))}</span>
          </div>
          <button
            onClick={handleExportCSV}
            className="py-2 px-3.5 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition-all cursor-pointer uppercase tracking-wider"
            id="export-csv-btn"
          >
            <Download className="w-4 h-4 text-gold-accent" />
            <span>Ekspor CSV</span>
          </button>
        </div>

        {/* LOADING GRACE STATE */}
        {loading ? (
          <div className="w-full bg-white rounded-2xl p-12 shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary-navy" />
            <span className="text-sm font-medium text-slate-400">Menyusun rekap harian sekolah...</span>
          </div>
        ) : teachers.length === 0 ? (
          <div className="w-full bg-white rounded-2xl p-12 shadow-sm border border-dashed border-slate-200 text-center flex flex-col items-center justify-center">
            <XCircle className="w-12 h-12 text-slate-300 mb-3" />
            <h5 className="text-sm font-bold text-primary-navy">Tidak Ada Guru Terdaftar</h5>
            <p className="text-xs text-slate-400 mt-1">Belum ada akun guru aktif di sekolah. Silakan kelola guru terlebih dahulu.</p>
          </div>
        ) : (
          <>
            {/* MOBILE ONLY ACCORDION/LIST CARDS */}
            <div className="space-y-4 md:hidden" id="mobile-attendance-stacked-list">
              {teachers.map(teacher => {
                const rec = attendanceRecords.find(r => r.uid === teacher.uid);
                const hasIn = !!rec?.check_in_time;
                const hasOut = !!rec?.check_out_time;

                return (
                  <div 
                    key={teacher.uid}
                    className="bg-white rounded-2xl p-4 shadow-level1 border border-slate-100 flex flex-col space-y-3 relative overflow-hidden"
                  >
                    {/* Status badge and avatar row */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {teacher.photo_url ? (
                          <img 
                            src={teacher.photo_url} 
                            alt="avatar" 
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover border border-slate-100"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-primary-navy/5 flex items-center justify-center text-primary-navy font-bold text-xs">
                            {teacher.full_name?.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h4 className="text-sm font-bold text-primary-navy">{teacher.full_name}</h4>
                          <span className="text-[10px] text-slate-400 font-sans">{teacher.email}</span>
                        </div>
                      </div>

                      {/* Status Badging */}
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                        rec?.status === "tepat_waktu" ? "bg-green-success/15 text-green-success" :
                        rec?.status === "terlambat" ? "bg-yellow-warning/15 text-yellow-warning" :
                        rec?.status === "izin" ? "bg-blue-50 text-blue-700" :
                        rec?.status === "sakit" ? "bg-amber-50 text-amber-700" :
                        "bg-red-danger/15 text-red-danger"
                      }`}>
                        {rec?.status === "tepat_waktu" ? "Hadir Tepat" :
                         rec?.status === "terlambat" ? "Terlambat" :
                         rec?.status === "izin" ? "Izin" :
                         rec?.status === "sakit" ? "Sakit" : "Tidak Hadir"}
                      </span>
                    </div>

                    {/* Clock In - Out grids */}
                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-50 text-xs">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Jam Masuk:</span>
                        <p className="font-bold text-slate-700 font-sans mt-0.5">{rec?.check_in_time ? `${rec.check_in_time} WIB` : "-"}</p>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Jam Keluar:</span>
                        <p className="font-bold text-slate-700 font-sans mt-0.5">{rec?.check_out_time ? `${rec.check_out_time} WIB` : "-"}</p>
                      </div>
                    </div>

                    {/* Verification and Info row */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex flex-wrap items-center justify-between text-[10px] gap-2">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-500">
                        <span>Wajah:</span>
                        <span className={rec?.face_verified_in ? "text-green-success" : "text-red-danger"}>
                          {rec?.face_verified_in ? "Verified ✓" : "Failed ✗"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-500">
                        <span>Lokasi:</span>
                        <span className={rec?.is_within_area ? "text-green-success" : "text-red-danger"}>
                          {rec?.is_within_area ? "Valid ✓" : "Outside Area ✗"}
                        </span>
                      </div>
                    </div>

                    {rec?.notes && (
                      <p className="text-[10px] text-slate-500 italic px-1 font-sans">
                        Catatan: "{rec.notes}"
                      </p>
                    )}

                    {rec?.modified_by_admin && (
                      <span className="text-[8px] uppercase tracking-wider font-extrabold text-gold-accent pl-1 block">
                        ✓ DIUBAH ADMIN
                      </span>
                    )}

                    {/* Actions button */}
                    <button
                      onClick={() => handleOpenEdit(teacher, rec)}
                      className="w-full mt-2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-primary-navy" />
                      <span>Ubah Status</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP RESPONSIVE TABLE VIEW */}
            <div className="hidden md:block bg-white rounded-2xl shadow-level1 overflow-hidden border border-slate-100" id="desktop-attendance-table">
              <table className="w-full border-collapse text-left text-sm" id="attendance-table-body">
                <thead className="bg-[#FAF9F5] border-b border-slate-100">
                  <tr className="text-xs uppercase text-slate-400 font-extrabold tracking-wider">
                    <th className="py-4 px-5">Nama Guru</th>
                    <th className="py-4 px-5">Jam Masuk</th>
                    <th className="py-4 px-5">Jam Keluar</th>
                    <th className="py-4 px-5">Status</th>
                    <th className="py-4 px-5">Muka</th>
                    <th className="py-4 px-5">GPS</th>
                    <th className="py-4 px-5">Catatan</th>
                    <th className="py-4 px-5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                  {teachers.map(teacher => {
                    const rec = attendanceRecords.find(r => r.uid === teacher.uid);
                    
                    return (
                      <tr key={teacher.uid} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            {teacher.photo_url ? (
                              <img src={teacher.photo_url} alt="portrait" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-primary-navy font-black">{teacher.full_name?.charAt(0)}</div>
                            )}
                            <div>
                              <p className="font-bold text-primary-navy">{teacher.full_name}</p>
                              <span className="text-[10px] text-slate-400 font-sans">{teacher.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-5 font-bold font-sans">
                          {rec?.check_in_time ? `${rec.check_in_time} WIB` : "-"}
                        </td>
                        <td className="py-3 px-5 font-bold font-sans">
                          {rec?.check_out_time ? `${rec.check_out_time} WIB` : "-"}
                        </td>
                        <td className="py-3 px-5">
                          <span className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                            rec?.status === "tepat_waktu" ? "bg-green-success/15 text-green-success" :
                            rec?.status === "terlambat" ? "bg-yellow-warning/15 text-yellow-warning" :
                            rec?.status === "izin" ? "bg-blue-50 text-blue-700" :
                            rec?.status === "sakit" ? "bg-amber-50 text-amber-700" :
                            "bg-red-danger/15 text-red-danger"
                          }`}>
                            {rec?.status === "tepat_waktu" ? "Hadir Tepat" :
                             rec?.status === "terlambat" ? "Terlambat" :
                             rec?.status === "izin" ? "Izin" :
                             rec?.status === "sakit" ? "Sakit" : "Tidak Hadir"}
                          </span>
                        </td>
                        <td className="py-3 px-5 font-semibold">
                          {rec?.face_verified_in ? (
                            <span className="text-green-success">Verified ✓</span>
                          ) : rec?.check_in_time ? (
                            <span className="text-red-danger">Failed ✗</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-5 font-semibold">
                          {rec?.is_within_area ? (
                            <span className="text-green-success">Valid ✓</span>
                          ) : rec?.check_in_time ? (
                            <span className="text-red-danger">Outside ✗</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-5 font-sans font-medium text-slate-500 overflow-hidden text-ellipsis max-w-xs" title={rec?.notes}>
                          <p className="truncate">{rec?.notes || "-"}</p>
                          {rec?.modified_by_admin && (
                            <span className="text-[8px] font-semibold text-gold-accent tracking-wider uppercase block mt-0.5">Diubah Admin</span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-center">
                          <button
                            onClick={() => handleOpenEdit(teacher, rec)}
                            className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 mx-auto"
                          >
                            <Edit3 className="w-3 h-3 text-primary-navy" />
                            <span>Ubah</span>
                          </button>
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

      {/* MANUAL STATUS ADJUSTMENT MODAL */}
      {editModal?.show && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-gold-accent animate-[scaleIn_0.20s_ease-out]" id="manual_status_modal">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-primary-navy">Ubah Status Absensi</h3>
              <button 
                onClick={() => setEditModal(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold font-sans cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4" id="manual_status_form">
              
              {/* Teacher and Date readout */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-150 font-sans">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">GURU:</span>
                  <span className="font-bold text-slate-800">{editModal.namaGuru}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">TANGGAL:</span>
                  <span className="font-bold text-slate-800">{editModal.tanggal}</span>
                </div>
              </div>

              {/* Status Selector dropdown */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Status Kehadiran</label>
                <select
                  value={editModal.status}
                  onChange={(e) => setEditModal({ ...editModal, status: e.target.value as AttendanceStatus })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy focus:border-transparent text-sm text-slate-800 cursor-pointer"
                  id="admin_status_select"
                >
                  <option value="tepat_waktu">Tepat Waktu (Hadir)</option>
                  <option value="terlambat">Terlambat (Hadir)</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                  <option value="tidak_hadir">Tidak Hadir (Alpa)</option>
                </select>
              </div>

              {/* Check-In and Check-Out Time Modifiers */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Jam Masuk (WIB)</label>
                  <input
                    type="text"
                    value={editModal.checkInTime}
                    placeholder="e.g. 07:15"
                    onChange={(e) => setEditModal({ ...editModal, checkInTime: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy font-mono text-sm text-slate-800"
                    id="admin_checkin_time_input"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Jam Keluar (WIB)</label>
                  <input
                    type="text"
                    value={editModal.checkOutTime}
                    placeholder="e.g. 16:05"
                    onChange={(e) => setEditModal({ ...editModal, checkOutTime: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy font-mono text-sm text-slate-800"
                    id="admin_checkout_time_input"
                  />
                </div>
              </div>

              {/* Admin notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Catatan Admin</label>
                <textarea
                  value={editModal.notes}
                  rows={3}
                  placeholder="Masukkan alasan atau catatan penyesuaian..."
                  onChange={(e) => setEditModal({ ...editModal, notes: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy text-sm font-sans text-slate-800"
                  id="admin_notes_textarea"
                />
              </div>

              {/* Submit Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  disabled={savingEdit}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer text-center uppercase border border-slate-200 disabled:opacity-50"
                  id="cancel-edit-btn"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="py-3 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer text-center uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50"
                  id="submit-edit-btn"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>MENYIMPAN...</span>
                    </>
                  ) : (
                    <span>Simpan</span>
                  )}
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* MOBILE DESKTOP FIXED BOTTOM NAVBAR */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2.5 flex justify-around max-w-md mx-auto rounded-t-2xl z-40 md:hidden animate-[slideUp_0.3s_ease-out]">
        <button 
          onClick={() => navigate("/admin/dashboard")}
          className="flex flex-col items-center gap-1 text-[11px] font-bold transition-all text-primary-navy cursor-pointer"
        >
          <div className="w-10 h-10 bg-gold-accent/15 rounded-full flex items-center justify-center text-gold-accent">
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

    </div>
  );
};
