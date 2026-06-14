import React, { useState } from "react";
import { UserProfile, AttendanceRecord, TeacherScore, AttendanceStatus } from "../../../types";
import { TeacherAvatar } from "./TeacherAvatar";
import { DivisionBadge } from "./DivisionBadge";
import { StatusBadge } from "./StatusBadge";
import { ScoreBadge } from "./ScoreBadge";
import { isBelumAbsen } from "../../../utils/dashboardStats";
import { Search, LayoutGrid, List, Edit3, User, Clock, CheckCircle, XCircle, Info, ChevronRight, Loader2 } from "lucide-react";

interface TeacherDirectoryProps {
  teachers: UserProfile[];
  records: AttendanceRecord[];
  scores: TeacherScore[];
  activeDivision: string;
  onSelectDivision: (div: string) => void;
  onSelectTeacher: (teacher: UserProfile) => void;
  onOpenEditStatus: (teacher: UserProfile, rec?: AttendanceRecord) => void;
  isLoading: boolean;
}

type ViewMode = "card" | "table";

export const TeacherDirectory: React.FC<TeacherDirectoryProps> = ({
  teachers,
  records,
  scores,
  activeDivision,
  onSelectDivision,
  onSelectTeacher,
  onOpenEditStatus,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // Fetch helper records for a teacher
  const getAttendanceRecord = (uid: string) => records.find(r => r.uid === uid);
  const getTeacherScore = (uid: string) => scores.find(s => s.uid === uid);

  // Status text resolver for filtering
  const getStatusKey = (rec?: AttendanceRecord): string => {
    if (isBelumAbsen(rec)) return "belum_absen";
    return rec?.status || "belum_absen";
  };

  // 1. Division filtering
  const divisionFiltered = React.useMemo(() => {
    if (activeDivision === "all") return teachers;
    return teachers.filter(t => t.division === activeDivision);
  }, [teachers, activeDivision]);

  // 2. Search query filtering
  const searchFiltered = React.useMemo(() => {
    if (!searchQuery.trim()) return divisionFiltered;
    const q = searchQuery.toLowerCase();
    return divisionFiltered.filter(t => t.full_name.toLowerCase().includes(q));
  }, [divisionFiltered, searchQuery]);

  // 3. Status filtering
  const finalFiltered = React.useMemo(() => {
    if (statusFilter === "all") return searchFiltered;
    return searchFiltered.filter(t => {
      const rec = getAttendanceRecord(t.uid);
      const statusKey = getStatusKey(rec);
      
      // Map 'tidak_hadir' to Alpha
      if (statusFilter === "tidak_hadir") {
        return statusKey === "tidak_hadir";
      }
      return statusKey === statusFilter;
    });
  }, [searchFiltered, statusFilter, records]);

  // Count active teachers per division for badges
  const getDivisionCount = (divKey: string) => {
    if (divKey === "all") return teachers.length;
    return teachers.filter(t => t.division === divKey).length;
  };

  const divisions = [
    { key: "all", label: "Semua", icon: "🏫" },
    { key: "tk", label: "TK", icon: "🧸" },
    { key: "sd", label: "SD", icon: "📚" },
    { key: "smp", label: "SMP", icon: "🔬" },
    { key: "sma", label: "SMA", icon: "🎓" },
  ];

  return (
    <section className="bg-white rounded-3xl p-6 shadow-level1 border border-slate-100/80 space-y-6">
      {/* Title block */}
      <div>
        <h3 className="text-base font-extrabold text-primary-navy tracking-tight">
          Direktori Absensi Guru
        </h3>
        <p className="text-xs text-slate-400 font-medium mt-1">
          Lihat status absensi guru berdasarkan divisi.
        </p>
      </div>

      {/* Filter and controls row */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-5">
        
        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-1 max-w-2xl">
          {/* Search box */}
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari nama guru..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy/20 text-xs text-slate-700 font-sans"
            />
          </div>

          {/* Status Select */}
          <div className="w-full sm:w-48">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full bg-slate-50 text-slate-700 text-xs font-bold rounded-xl px-3 py-2 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer h-[34px]"
            >
              <option value="all">🟢 Semua Status</option>
              <option value="tepat_waktu">⏱️ Tepat Waktu</option>
              <option value="terlambat">⏰ Terlambat</option>
              <option value="belum_absen">📂 Belum Absen</option>
              <option value="tidak_hadir">🚨 Alpha</option>
              <option value="izin">📝 Izin</option>
              <option value="sakit">🤒 Sakit</option>
            </select>
          </div>
        </div>

        {/* View toggler (hidden on mobile, default table on desktop) */}
        <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode("table")}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${viewMode === "table" ? "bg-white text-primary-navy shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
            title="Tampilan Tabel"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode("card")}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${viewMode === "card" ? "bg-white text-primary-navy shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
            title="Tampilan Kartu"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Division selection tabs with count badges */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {divisions.map(div => {
          const isActive = activeDivision === div.key;
          const count = getDivisionCount(div.key);
          return (
            <button
              key={div.key}
              onClick={() => onSelectDivision(div.key)}
              className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border
                ${isActive
                  ? "bg-primary-navy text-white border-primary-navy shadow-sm"
                  : "bg-white text-slate-500 border-slate-100 hover:border-slate-200"
                }
              `}
            >
              <span>{div.icon}</span>
              <span>{div.label}</span>
              <span className={`font-sans text-[10px] px-1.5 py-0.2 rounded-full font-bold
                ${isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Directory content area */}
      {isLoading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary-navy mx-auto mb-2" />
          <span className="text-xs text-slate-400 font-semibold font-sans">Memuat data guru...</span>
        </div>
      ) : divisionFiltered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
          <Info className="w-10 h-10 text-slate-200 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-primary-navy">Belum ada guru di divisi ini</h4>
          <p className="text-xs text-slate-400 mt-0.5">Silakan tambahkan data guru melalui menu Kelola Guru.</p>
        </div>
      ) : finalFiltered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
          <Info className="w-10 h-10 text-slate-200 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-primary-navy">Tidak ada guru yang cocok</h4>
          <p className="text-xs text-slate-400 mt-0.5">Silakan ganti kata kunci pencarian atau filter status Anda.</p>
        </div>
      ) : (
        <>
          {/* Mobile View: force Cards view. Desktop: conditional card / table */}
          <div className={`grid grid-cols-1 gap-3.5 md:hidden ${viewMode === "card" ? "md:grid md:grid-cols-2 lg:grid-cols-3" : ""}`}>
            {finalFiltered.map(teacher => {
              const rec = getAttendanceRecord(teacher.uid);
              const score = getTeacherScore(teacher.uid);
              return (
                <div
                  key={teacher.uid}
                  onClick={() => onSelectTeacher(teacher)}
                  className="bg-white border border-slate-100 hover:border-slate-200 hover:shadow-md rounded-3xl p-4.5 shadow-sm transition-all duration-200 cursor-pointer relative group flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <TeacherAvatar photoUrl={teacher.photo_url} name={teacher.full_name} size={44} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs font-extrabold text-primary-navy truncate group-hover:text-gold-accent transition-colors">
                            {teacher.full_name}
                          </h4>
                          <DivisionBadge division={teacher.division} />
                        </div>
                        <span className="text-[10px] text-slate-400 font-sans truncate block mt-0.5">{teacher.email}</span>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors flex-shrink-0" />
                  </div>

                  {/* Attendance info strip */}
                  <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-[10px] font-semibold text-slate-500 font-sans">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {rec?.check_in_time ? (
                          <>
                            <strong className="text-slate-700">{rec.check_in_time}</strong>
                            {rec.check_out_time && <> - <strong className="text-slate-700">{rec.check_out_time}</strong></>}
                          </>
                        ) : (
                          "Belum Absen"
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusBadge status={getStatusKey(rec) as AttendanceStatus | "belum_absen"} />
                    </div>
                  </div>

                  {/* Action buttons footer inside card */}
                  <div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
                    <div>
                      {score && (
                        <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
                          <span>Skor:</span>
                          <span className="font-extrabold text-slate-600 font-sans">{score.score}</span>
                          <span className="text-[9px] text-slate-400">({score.predicate})</span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        onOpenEditStatus(teacher, rec);
                      }}
                      className="py-1 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-lg text-[9px] font-bold text-primary-navy flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3 text-gold-accent" />
                      <span>Ubah Status</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className={`hidden md:block ${viewMode === "table" ? "" : "md:hidden"}`}>
            <div className="border border-slate-100 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-4 px-4">Nama Guru</th>
                    <th className="py-4 px-4">Status</th>
                    <th className="py-4 px-4">Jam Masuk</th>
                    <th className="py-4 px-4">Jam Keluar</th>
                    <th className="py-4 px-4 text-center">Wajah</th>
                    <th className="py-4 px-4 text-center">GPS</th>
                    <th className="py-4 px-4 text-center">Skor Kinerja</th>
                    <th className="py-4 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {finalFiltered.map(teacher => {
                    const rec = getAttendanceRecord(teacher.uid);
                    const score = getTeacherScore(teacher.uid);
                    return (
                      <tr
                        key={teacher.uid}
                        onClick={() => onSelectTeacher(teacher)}
                        className="hover:bg-slate-50/40 transition-colors cursor-pointer group"
                      >
                        {/* Name and avatar */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <TeacherAvatar photoUrl={teacher.photo_url} name={teacher.full_name} size={34} />
                            <div>
                              <p className="font-extrabold text-slate-800 group-hover:text-primary-navy transition-colors">
                                {teacher.full_name}
                              </p>
                              <div className="flex items-center gap-1 mt-0.5">
                                <DivisionBadge division={teacher.division} />
                                <span className="text-[9px] text-slate-400 font-sans">{teacher.email}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-4">
                          <StatusBadge status={getStatusKey(rec) as AttendanceStatus | "belum_absen"} />
                        </td>

                        {/* Check-in time */}
                        <td className="py-3.5 px-4 font-bold text-slate-700 font-sans">
                          {rec?.check_in_time ? `${rec.check_in_time} WIB` : "—"}
                        </td>

                        {/* Check-out time */}
                        <td className="py-3.5 px-4 font-bold text-slate-700 font-sans">
                          {rec?.check_out_time ? `${rec.check_out_time} WIB` : "—"}
                        </td>

                        {/* Face verified */}
                        <td className="py-3.5 px-4 text-center">
                          {rec?.face_verified_in ? (
                            <CheckCircle className="w-4.5 h-4.5 text-green-success mx-auto" />
                          ) : rec?.check_in_time ? (
                            <XCircle className="w-4.5 h-4.5 text-red-danger mx-auto" />
                          ) : (
                            <span className="text-slate-300 font-sans">—</span>
                          )}
                        </td>

                        {/* GPS verified */}
                        <td className="py-3.5 px-4 text-center">
                          {rec?.is_within_area ? (
                            <CheckCircle className="w-4.5 h-4.5 text-green-success mx-auto" />
                          ) : rec?.check_in_time ? (
                            <XCircle className="w-4.5 h-4.5 text-red-danger mx-auto" />
                          ) : (
                            <span className="text-slate-300 font-sans">—</span>
                          )}
                        </td>

                        {/* Monthly Score */}
                        <td className="py-3.5 px-4 text-center">
                          {score ? (
                            <ScoreBadge score={score.score} predicate={score.predicate} />
                          ) : (
                            <span className="text-slate-300 font-sans">—</span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => onOpenEditStatus(teacher, rec)}
                            className="inline-flex items-center gap-1.5 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold transition-all cursor-pointer mx-auto"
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
          </div>

          {/* Desktop Grid Cards view (if toggled) */}
          <div className={`hidden ${viewMode === "card" ? "md:grid md:grid-cols-2 lg:grid-cols-3 gap-4" : ""}`}>
            {finalFiltered.map(teacher => {
              const rec = getAttendanceRecord(teacher.uid);
              const score = getTeacherScore(teacher.uid);
              return (
                <div
                  key={teacher.uid}
                  onClick={() => onSelectTeacher(teacher)}
                  className="bg-white border border-slate-100 hover:border-slate-200 hover:shadow-md rounded-3xl p-5 shadow-sm transition-all duration-200 cursor-pointer relative group flex flex-col justify-between min-h-[145px]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <TeacherAvatar photoUrl={teacher.photo_url} name={teacher.full_name} size={48} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-extrabold text-primary-navy truncate group-hover:text-gold-accent transition-colors">
                            {teacher.full_name}
                          </h4>
                          <DivisionBadge division={teacher.division} />
                        </div>
                        <span className="text-[10px] text-slate-400 font-sans truncate block mt-0.5">{teacher.email}</span>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors flex-shrink-0" />
                  </div>

                  {/* Attendance info strip */}
                  <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs font-semibold text-slate-500 font-sans">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>
                        {rec?.check_in_time ? (
                          <>
                            <strong className="text-slate-700">{rec.check_in_time}</strong>
                            {rec.check_out_time && <> - <strong className="text-slate-700">{rec.check_out_time}</strong></>}
                          </>
                        ) : (
                          "Belum Absen"
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusBadge status={getStatusKey(rec) as AttendanceStatus | "belum_absen"} />
                    </div>
                  </div>

                  {/* Action buttons footer inside card */}
                  <div className="mt-3.5 pt-3 border-t border-slate-50 flex items-center justify-between">
                    <div>
                      {score && (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                          <span>Skor:</span>
                          <span className="font-extrabold text-slate-600 font-sans">{score.score}</span>
                          <span className="text-[9px] text-slate-400">({score.predicate})</span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        onOpenEditStatus(teacher, rec);
                      }}
                      className="py-1 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-lg text-[10px] font-bold text-primary-navy flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-gold-accent" />
                      <span>Ubah Status</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
