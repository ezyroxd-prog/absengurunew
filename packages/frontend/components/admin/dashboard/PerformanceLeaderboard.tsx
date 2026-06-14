import React from "react";
import { UserProfile, TeacherScore } from "../../../types";
import { TeacherAvatar } from "./TeacherAvatar";
import { DivisionBadge } from "./DivisionBadge";
import { ScoreBadge } from "./ScoreBadge";
import { LeaderboardItem, LeaderboardSortType, sortLeaderboard } from "../../../utils/scoreUtils";
import { Trophy, TrendingUp, Loader2, Award, ArrowUpRight } from "lucide-react";

interface PerformanceLeaderboardProps {
  scores: TeacherScore[];
  teachers: UserProfile[];
  selectedMonth: string;
  selectedYear: number;
  selectedDivision: string;
  selectedSort: LeaderboardSortType;
  onChangeMonth: (m: string) => void;
  onChangeYear: (y: number) => void;
  onChangeDivision: (d: string) => void;
  onChangeSort: (s: LeaderboardSortType) => void;
  onUpdateScores: () => void;
  isUpdating: boolean;
  onSelectTeacher: (t: UserProfile) => void;
}

const MONTHS = [
  { v: "01", l: "Januari" }, { v: "02", l: "Februari" }, { v: "03", l: "Maret" },
  { v: "04", l: "April"   }, { v: "05", l: "Mei"      }, { v: "06", l: "Juni"  },
  { v: "07", l: "Juli"    }, { v: "08", l: "Agustus"  }, { v: "09", l: "September" },
  { v: "10", l: "Oktober" }, { v: "11", l: "November" }, { v: "12", l: "Desember"  },
];

export const PerformanceLeaderboard: React.FC<PerformanceLeaderboardProps> = ({
  scores,
  teachers,
  selectedMonth,
  selectedYear,
  selectedDivision,
  selectedSort,
  onChangeMonth,
  onChangeYear,
  onChangeDivision,
  onChangeSort,
  onUpdateScores,
  isUpdating,
  onSelectTeacher,
}) => {

  // Map scores to leaderboard items
  const leaderboardItems: LeaderboardItem[] = React.useMemo(() => {
    return scores
      .map(sc => ({ sc, t: teachers.find(t => t.uid === sc.uid) }))
      .filter(x => x.t && (selectedDivision === "all" || x.t?.division === selectedDivision));
  }, [scores, teachers, selectedDivision]);

  // Sort according to selection
  const sortedItems = React.useMemo(() => {
    return sortLeaderboard(leaderboardItems, selectedSort);
  }, [leaderboardItems, selectedSort]);

  // Split into Top 3 and Rest
  const topThree = sortedItems.slice(0, 3);
  const remainingItems = sortedItems.slice(3);

  const getRankMedal = (rank: number) => {
    if (rank === 1) return { icon: "🥇", color: "text-amber-500 bg-amber-50 border-amber-200" };
    if (rank === 2) return { icon: "🥈", color: "text-slate-400 bg-slate-50 border-slate-200" };
    if (rank === 3) return { icon: "🥉", color: "text-amber-700 bg-amber-50/50 border-amber-200/50" };
    return null;
  };

  return (
    <section className="bg-white rounded-3xl p-6 shadow-level1 border border-slate-100/80 space-y-6">
      {/* Header and Sync Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-gold-accent" />
            <h3 className="text-base font-extrabold text-primary-navy tracking-tight">
              Leaderboard Skor Kinerja
            </h3>
          </div>
          <p className="text-xs text-slate-400 font-medium">
            Peringkat berdasarkan skor kehadiran bulan berjalan.
          </p>
        </div>

        {/* Scoring Generator Button & Helper Text */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 self-stretch lg:self-auto min-w-0">
          <div className="text-[10px] text-slate-400 font-medium max-w-xs text-left sm:text-right">
            Gunakan tombol ini setelah admin mengubah status izin, sakit, atau alpha.
          </div>
          <button
            onClick={onUpdateScores}
            disabled={isUpdating}
            className="flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-sm hover:bg-primary-navy/95 cursor-pointer transition-all disabled:opacity-50"
          >
            {isUpdating ? (
              <Loader2 className="w-4 h-4 animate-spin text-gold-accent" />
            ) : (
              <TrendingUp className="w-4 h-4 text-gold-accent" />
            )}
            <span>Update Skor Bulanan</span>
          </button>
        </div>
      </div>

      {/* Controls & Filters row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50/60 p-3.5 rounded-2xl border border-slate-100">
        {/* Month Selector */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bulan</label>
          <select
            value={selectedMonth}
            onChange={e => onChangeMonth(e.target.value)}
            className="w-full bg-white text-slate-700 text-xs font-extrabold rounded-xl px-3 py-2.5 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
          >
            {MONTHS.map(m => (
              <option key={m.v} value={m.v}>{m.l}</option>
            ))}
          </select>
        </div>

        {/* Year Selector */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tahun</label>
          <select
            value={selectedYear}
            onChange={e => onChangeYear(parseInt(e.target.value))}
            className="w-full bg-white text-slate-700 text-xs font-extrabold rounded-xl px-3 py-2.5 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
          >
            {[2024, 2025, 2026].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        {/* Division Filter */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unit / Divisi</label>
          <select
            value={selectedDivision}
            onChange={e => onChangeDivision(e.target.value)}
            className="w-full bg-white text-slate-700 text-xs font-extrabold rounded-xl px-3 py-2.5 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
          >
            <option value="all">🏫 Semua Unit</option>
            <option value="tk">🧸 Masa TK</option>
            <option value="sd">📚 Unit SD</option>
            <option value="smp">🔬 Unit SMP</option>
            <option value="sma">🎓 Unit SMA</option>
          </select>
        </div>

        {/* Sort Selector */}
        <div className="space-y-1">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Urutkan Berdasarkan</label>
          <select
            value={selectedSort}
            onChange={e => onChangeSort(e.target.value as LeaderboardSortType)}
            className="w-full bg-white text-slate-700 text-xs font-extrabold rounded-xl px-3 py-2.5 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-navy/20 cursor-pointer"
          >
            <option value="score_desc">💯 Skor Tertinggi</option>
            <option value="tepat_waktu_desc">⏱️ Paling Tepat Waktu</option>
            <option value="hadir_desc">✅ Paling Sering Hadir</option>
            <option value="terlambat_desc">⚠️ Terlambat Terbanyak</option>
            <option value="tidak_hadir_desc">🚨 Alpha Terbanyak</option>
          </select>
        </div>
      </div>

      {/* Leaderboard content */}
      {sortedItems.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
          <Trophy className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <h4 className="text-sm font-bold text-primary-navy">Belum Ada Skor Kinerja</h4>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Belum ada data skor yang dihitung untuk periode ini. Klik "Update Skor Bulanan" di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top 3 Spotlight highlight Cards */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-3">
              {/* Rank 2 (left) */}
              {topThree[1] && (
                <div
                  onClick={() => onSelectTeacher(topThree[1].t!)}
                  className="bg-white border-2 border-slate-100 rounded-3xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center relative order-2 md:order-1"
                >
                  <div className="absolute top-3 left-4 text-xl">🥈</div>
                  <div className="flex flex-col items-center">
                    <TeacherAvatar photoUrl={topThree[1].t?.photo_url} name={topThree[1].t!.full_name} size={64} className="border-2 border-slate-100 shadow-sm" />
                    <h4 className="font-extrabold text-sm text-primary-navy mt-3 line-clamp-1">{topThree[1].t!.full_name}</h4>
                    <DivisionBadge division={topThree[1].t!.division} className="mt-1" />
                    <ScoreBadge score={topThree[1].sc.score} predicate={topThree[1].sc.predicate} className="mt-4" />
                    <div className="mt-3 text-[10px] text-slate-400 font-semibold border-t border-slate-50 pt-2.5 w-full flex items-center justify-center gap-1 hover:text-primary-navy">
                      <span>Lihat detail</span> <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              )}

              {/* Rank 1 (center spotlight - taller) */}
              {topThree[0] && (
                <div
                  onClick={() => onSelectTeacher(topThree[0].t!)}
                  className="bg-gradient-to-b from-amber-50/30 to-white border-2 border-amber-200 rounded-3xl p-6 shadow-md hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer text-center relative order-1 md:order-2 md:pb-8"
                >
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-white rounded-full p-1 shadow-sm border border-amber-200">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col items-center mt-1">
                    <div className="absolute top-4 left-5 text-2xl">🥇</div>
                    <TeacherAvatar photoUrl={topThree[0].t?.photo_url} name={topThree[0].t!.full_name} size={76} className="border-4 border-white shadow-md" />
                    <h4 className="font-black text-base text-primary-navy mt-3 line-clamp-1">{topThree[0].t!.full_name}</h4>
                    <DivisionBadge division={topThree[0].t!.division} className="mt-1.5" />
                    <ScoreBadge score={topThree[0].sc.score} predicate={topThree[0].sc.predicate} className="mt-4" />
                    <div className="mt-3 text-[10px] text-slate-400 font-semibold border-t border-slate-50 pt-2.5 w-full flex items-center justify-center gap-1 hover:text-primary-navy">
                      <span>Lihat detail</span> <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              )}

              {/* Rank 3 (right) */}
              {topThree[2] && (
                <div
                  onClick={() => onSelectTeacher(topThree[2].t!)}
                  className="bg-white border-2 border-slate-100 rounded-3xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center relative order-3"
                >
                  <div className="absolute top-3 left-4 text-xl">🥉</div>
                  <div className="flex flex-col items-center">
                    <TeacherAvatar photoUrl={topThree[2].t?.photo_url} name={topThree[2].t!.full_name} size={64} className="border-2 border-slate-100 shadow-sm" />
                    <h4 className="font-extrabold text-sm text-primary-navy mt-3 line-clamp-1">{topThree[2].t!.full_name}</h4>
                    <DivisionBadge division={topThree[2].t!.division} className="mt-1" />
                    <ScoreBadge score={topThree[2].sc.score} predicate={topThree[2].sc.predicate} className="mt-4" />
                    <div className="mt-3 text-[10px] text-slate-400 font-semibold border-t border-slate-50 pt-2.5 w-full flex items-center justify-center gap-1 hover:text-primary-navy">
                      <span>Lihat detail</span> <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Remaining Ranks List */}
          {remainingItems.length > 0 && (
            <div className="border border-slate-100 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 text-center w-12">Peringkat</th>
                    <th className="py-3 px-4">Guru</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Statistik Bulan Ini</th>
                    <th className="py-3 px-4 text-right">Skor Kinerja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {remainingItems.map(({ sc, t }, index) => {
                    const rank = index + 4;
                    return (
                      <tr
                        key={sc.uid}
                        onClick={() => onSelectTeacher(t!)}
                        className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-4 text-center font-bold text-slate-400 font-sans">
                          #{rank}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <TeacherAvatar photoUrl={t?.photo_url} name={t!.full_name} size={36} />
                            <div>
                              <p className="font-bold text-slate-800 group-hover:text-primary-navy transition-colors">
                                {t!.full_name}
                              </p>
                              <DivisionBadge division={t!.division} className="mt-0.5" />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell">
                          <div className="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500 font-sans">
                            <span className="bg-green-50 text-green-700 px-2 py-0.5 rounded-md">{sc.total_tepat_waktu} Tepat</span>
                            <span className="bg-yellow-50 text-yellow-700 px-2 py-0.5 rounded-md">{sc.total_terlambat} Lambat</span>
                            <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md">{sc.total_tidak_hadir} Alpa</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <ScoreBadge score={sc.score} predicate={sc.predicate} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
