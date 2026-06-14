import { TeacherScore, UserProfile } from "../types";

export type LeaderboardSortType =
  | "score_desc"
  | "tepat_waktu_desc"
  | "hadir_desc"
  | "terlambat_desc"
  | "tidak_hadir_desc";

export interface LeaderboardItem {
  sc: TeacherScore;
  t?: UserProfile;
}

export function sortLeaderboard(
  items: LeaderboardItem[],
  sortBy: LeaderboardSortType
): LeaderboardItem[] {
  return [...items].sort((a, b) => {
    const scoreA = a.sc.score;
    const scoreB = b.sc.score;
    
    switch (sortBy) {
      case "tepat_waktu_desc": {
        const valA = a.sc.total_tepat_waktu ?? 0;
        const valB = b.sc.total_tepat_waktu ?? 0;
        if (valB !== valA) return valB - valA;
        break;
      }
      case "hadir_desc": {
        const valA = (a.sc.total_tepat_waktu ?? 0) + (a.sc.total_terlambat ?? 0);
        const valB = (b.sc.total_tepat_waktu ?? 0) + (b.sc.total_terlambat ?? 0);
        if (valB !== valA) return valB - valA;
        break;
      }
      case "terlambat_desc": {
        const valA = a.sc.total_terlambat ?? 0;
        const valB = b.sc.total_terlambat ?? 0;
        if (valB !== valA) return valB - valA;
        break;
      }
      case "tidak_hadir_desc": {
        const valA = a.sc.total_tidak_hadir ?? 0;
        const valB = b.sc.total_tidak_hadir ?? 0;
        if (valB !== valA) return valB - valA;
        break;
      }
    }

    // Default tie-breakers (applicable for "score_desc" or when main metrics are equal):
    // 1. Higher score
    if (scoreB !== scoreA) return scoreB - scoreA;
    // 2. Higher total_tepat_waktu
    const tepatA = a.sc.total_tepat_waktu ?? 0;
    const tepatB = b.sc.total_tepat_waktu ?? 0;
    if (tepatB !== tepatA) return tepatB - tepatA;
    // 3. Lower total_terlambat
    const lambatA = a.sc.total_terlambat ?? 0;
    const lambatB = b.sc.total_terlambat ?? 0;
    if (lambatA !== lambatB) return lambatA - lambatB;
    // 4. Lower total_tidak_hadir (alpha)
    const alpaA = a.sc.total_tidak_hadir ?? 0;
    const alpaB = b.sc.total_tidak_hadir ?? 0;
    if (alpaA !== alpaB) return alpaA - alpaB;
    // 5. Alphabetical full_name
    const nameA = a.t?.full_name ?? "";
    const nameB = b.t?.full_name ?? "";
    return nameA.localeCompare(nameB);
  });
}
