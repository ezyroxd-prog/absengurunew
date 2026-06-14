import { AttendanceRecord, UserProfile, TeacherScore } from "../types";
import { isBelumAbsen } from "../utils/dashboardStats";

export interface DivisionStats {
  key: "tk" | "sd" | "smp" | "sma";
  label: string;
  icon: string;
  totalTeachers: number;
  presentToday: number;
  lateToday: number;
  notCheckedInToday: number;
  izinToday: number;
  sakitToday: number;
  averageScore: number;
  attendanceRate: number;
}

export function computeDivisionStats(
  teachers: UserProfile[],
  records: AttendanceRecord[],
  scores: TeacherScore[]
): DivisionStats[] {
  const divisions: Array<{ key: "tk" | "sd" | "smp" | "sma"; label: string; icon: string }> = [
    { key: "tk", label: "TK", icon: "🧸" },
    { key: "sd", label: "SD", icon: "📚" },
    { key: "smp", label: "SMP", icon: "🔬" },
    { key: "sma", label: "SMA", icon: "🎓" },
  ];

  return divisions.map(div => {
    const divTeachers = teachers.filter(t => t.division === div.key);
    let presentToday = 0;
    let lateToday = 0;
    let notCheckedInToday = 0;
    let izinToday = 0;
    let sakitToday = 0;

    divTeachers.forEach(t => {
      const r = records.find(x => x.uid === t.uid);
      if (isBelumAbsen(r)) {
        notCheckedInToday++;
      } else if (r?.status === "tepat_waktu") {
        presentToday++;
      } else if (r?.status === "terlambat") {
        presentToday++;
        lateToday++;
      } else if (r?.status === "izin") {
        izinToday++;
      } else if (r?.status === "sakit") {
        sakitToday++;
      } else {
        notCheckedInToday++;
      }
    });

    // Average monthly score for this division
    const divScores = scores.filter(s => {
      const t = teachers.find(x => x.uid === s.uid);
      return t && t.division === div.key;
    });
    const totalScoreSum = divScores.reduce((sum, s) => sum + s.score, 0);
    const averageScore = divScores.length > 0 ? Math.round(totalScoreSum / divScores.length) : 0;

    const attendanceRate = divTeachers.length > 0 ? Math.round((presentToday / divTeachers.length) * 100) : 0;

    return {
      key: div.key,
      label: div.label,
      icon: div.icon,
      totalTeachers: divTeachers.length,
      presentToday,
      lateToday,
      notCheckedInToday,
      izinToday,
      sakitToday,
      averageScore,
      attendanceRate,
    };
  });
}
