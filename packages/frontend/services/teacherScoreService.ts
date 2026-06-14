import { api } from "./api";
import { TeacherScore } from "../types";

export async function getTeacherScoreHistory(uid: string): Promise<TeacherScore[]> {
  if (!uid) return [];
  
  const scores = await api.getTeacherScores(undefined, undefined, uid);
  const scoresArray: TeacherScore[] = Array.isArray(scores) ? scores : [];

  scoresArray.sort((a, b) => {
    const yearA = Number(a.year || 0);
    const yearB = Number(b.year || 0);
    const monthA = Number(a.month || 0);
    const monthB = Number(b.month || 0);

    if (yearB !== yearA) return yearB - yearA;
    return monthB - monthA;
  });

  return scoresArray;
}

export async function generateMonthlyTeacherScore(uid: string, month: string, year: number): Promise<void> {
  return api.generateScores(month, year, uid);
}
