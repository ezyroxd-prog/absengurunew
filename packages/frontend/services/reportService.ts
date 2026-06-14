import { fetchApi } from "./api";

export const reportService = {
  async getDailyReport(date: string, division: string = "all"): Promise<any> {
    return fetchApi(`/api/admin/reports/attendance-daily?date=${date}&division=${division}`);
  },

  async getMonthlyReport(month: string, year: number, division: string = "all"): Promise<any> {
    return fetchApi(`/api/admin/reports/attendance-monthly?month=${month}&year=${year}&division=${division}`);
  },

  async getTeacherScoresReport(month: string, year: number, division: string = "all"): Promise<any> {
    return fetchApi(`/api/admin/reports/teacher-scores?month=${month}&year=${year}&division=${division}`);
  },

  async getReportPreview(
    type: "daily" | "monthly" | "score",
    format: "pdf" | "excel" | "csv",
    params: {
      date?: string;
      month?: string;
      year?: string;
      division?: string;
    }
  ): Promise<any> {
    const queryParams = new URLSearchParams({
      type,
      format,
      division: params.division || "all"
    });

    if (params.date) queryParams.append("date", params.date);
    if (params.month) queryParams.append("month", params.month);
    if (params.year) queryParams.append("year", params.year);

    return fetchApi(`/api/admin/reports/preview?${queryParams.toString()}`);
  }
};
