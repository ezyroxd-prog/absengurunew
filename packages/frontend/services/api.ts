import { UserProfile, AttendanceRecord, TeacherScore, MonthlySummary, AttendanceStatus } from "../types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";

export function getToken(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("absenguru_token");
  }
  return null;
}

export function setToken(token: string | null) {
  if (typeof window !== "undefined") {
    if (token) {
      localStorage.setItem("absenguru_token", token);
    } else {
      localStorage.removeItem("absenguru_token");
    }
  }
}

export async function fetchApi(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errMsg = "Terjadi kesalahan pada server";
    try {
      const errData = await response.json();
      errMsg = errData.error || errMsg;
    } catch (e) {}
    throw new Error(errMsg);
  }

  // Handle empty or text responses if needed
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await fetchApi("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    setToken(null);
  },

  async getMe(): Promise<UserProfile> {
    return fetchApi("/api/auth/me");
  },

  // Teachers
  async getTeachers(includeDeleted = false): Promise<UserProfile[]> {
    return fetchApi(`/api/teachers?include_deleted=${includeDeleted}`);
  },

  async createTeacher(teacherData: {
    full_name: string;
    email: string;
    phone: string;
    face_descriptor?: number[];
    photo_url?: string;
    password?: string;
    division?: "tk" | "sd" | "smp" | "sma";
  }): Promise<UserProfile> {
    return fetchApi("/api/teachers", {
      method: "POST",
      body: JSON.stringify(teacherData),
    });
  },

  async updateTeacher(
    uid: string,
    teacherData: {
      full_name: string;
      phone: string;
      division?: "tk" | "sd" | "smp" | "sma";
    }
  ): Promise<void> {
    return fetchApi(`/api/teachers/${uid}`, {
      method: "PUT",
      body: JSON.stringify(teacherData),
    });
  },

  async toggleTeacherStatus(uid: string, isActive: boolean): Promise<void> {
    return fetchApi("/api/teachers/status", {
      method: "POST",
      body: JSON.stringify({ uid, is_active: isActive }),
    });
  },

  async updateTeacherFaceData(uid: string, faceDescriptor: number[], photoUrl: string): Promise<void> {
    return fetchApi("/api/teachers/face-data", {
      method: "POST",
      body: JSON.stringify({ uid, face_descriptor: faceDescriptor, photo_url: photoUrl }),
    });
  },

  async archiveTeacher(uid: string): Promise<void> {
    return fetchApi(`/api/teachers/${uid}/archive`, {
      method: "POST",
    });
  },

  async restoreTeacher(uid: string): Promise<void> {
    return fetchApi(`/api/teachers/${uid}/restore`, {
      method: "POST",
    });
  },

  async deleteTeacherPermanent(uid: string): Promise<void> {
    return fetchApi(`/api/teachers/${uid}`, {
      method: "DELETE",
    });
  },

  // Attendance
  async getDailyAttendance(date: string, padding = false): Promise<AttendanceRecord[]> {
    return fetchApi(`/api/attendance/daily?date=${date}&padding=${padding}`);
  },

  async checkIn(
    uid: string,
    lat: number,
    lng: number,
    faceVerified: boolean,
    isWithinArea: boolean
  ): Promise<{ 
    success: boolean; 
    check_in_time: string; 
    status: AttendanceStatus; 
    location_status: string;
    is_holiday: boolean;
    holiday_title?: string | null;
    event_title?: string | null;
  }> {
    return fetchApi("/api/attendance/check-in", {
      method: "POST",
      body: JSON.stringify({ uid, lat, lng, face_verified: faceVerified, is_within_area: isWithinArea }),
    });
  },

  async checkOut(
    uid: string,
    lat: number,
    lng: number,
    faceVerified: boolean,
    isWithinArea: boolean
  ): Promise<{ 
    success: boolean; 
    check_out_time: string; 
    location_status: string;
    checkout_verification_status: string;
    event_title?: string | null;
  }> {
    return fetchApi("/api/attendance/check-out", {
      method: "POST",
      body: JSON.stringify({ uid, lat, lng, face_verified: faceVerified, is_within_area: isWithinArea }),
    });
  },

  async modifyAttendance(record: {
    id: string;
    uid: string;
    date: string;
    status: AttendanceStatus;
    check_in_time?: string;
    check_out_time?: string;
    notes?: string;
  }): Promise<void> {
    return fetchApi("/api/attendance/modify", {
      method: "POST",
      body: JSON.stringify(record),
    });
  },

  async getTeacherHistory(uid: string, month: string, year: number): Promise<AttendanceRecord[]> {
    return fetchApi(`/api/attendance/history?uid=${uid}&month=${month}&year=${year}`);
  },

  // Rekap
  async getMonthlySummaries(month: string, year: number): Promise<any[]> {
    return fetchApi(`/api/rekap/monthly?month=${month}&year=${year}`);
  },

  async getTeacherScores(month?: string, year?: number, uid?: string): Promise<any> {
    let url = "/api/rekap/scores?";
    const params: string[] = [];
    if (month) params.push(`month=${month}`);
    if (year) params.push(`year=${year}`);
    if (uid) params.push(`uid=${uid}`);
    url += params.join("&");
    return fetchApi(url);
  },

  async generateScores(month: string, year: number, uid?: string): Promise<void> {
    return fetchApi("/api/rekap/generate-scores", {
      method: "POST",
      body: JSON.stringify({ month, year, uid }),
    });
  },

  // File Upload
  async uploadFile(file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append("file", file);
    return fetchApi("/api/upload", {
      method: "POST",
      body: formData,
    });
  },
  
  // Admin Dashboard API
  async getAdminDashboardSummary(date: string, division = "all"): Promise<any> {
    return fetchApi(`/api/admin/dashboard-summary?date=${date}&division=${division}`);
  },

  async getAdminDivisionPerformance(date: string, month: string, year: number): Promise<any> {
    return fetchApi(`/api/admin/division-performance?date=${date}&month=${month}&year=${year}`);
  },

  async getAdminLeaderboard(month: string, year: number, division = "all", sort = "score_desc"): Promise<any> {
    return fetchApi(`/api/admin/leaderboard?month=${month}&year=${year}&division=${division}&sort=${sort}`);
  },

  async getAdminTeacherDirectory(date: string, division = "all", status = "all", search = ""): Promise<any> {
    const query = new URLSearchParams({
      date,
      division,
      status,
      search: search.trim()
    }).toString();
    return fetchApi(`/api/admin/teacher-directory?${query}`);
  },

  async getAdminTeacherProfile(uid: string): Promise<any> {
    return fetchApi(`/api/admin/teacher-profile/${uid}`);
  },

  async getAdminTeacherScoreHistory(uid: string): Promise<any> {
    return fetchApi(`/api/admin/teacher-score-history/${uid}`);
  },

  // Calendar Methods
  async getCalendar(month?: string, year?: number): Promise<any[]> {
    const params = new URLSearchParams();
    if (month) params.append("month", month);
    if (year) params.append("year", String(year));
    return fetchApi(`/api/admin/calendar?${params.toString()}`);
  },

  async createCalendar(data: {
    date: string;
    title: string;
    type: string;
    applies_to: string;
    is_workday: number;
    notes?: string;
  }): Promise<any> {
    return fetchApi("/api/admin/calendar", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  async updateCalendar(id: string, data: {
    title: string;
    type: string;
    applies_to: string;
    is_workday: number;
    notes?: string;
  }): Promise<any> {
    return fetchApi(`/api/admin/calendar/${id}`, {
      method: "PUT",
      body: JSON.stringify(data)
    });
  },

  async deleteCalendar(id: string): Promise<any> {
    return fetchApi(`/api/admin/calendar/${id}`, {
      method: "DELETE"
    });
  },

  async checkCalendarDate(date: string, division: string): Promise<{ is_holiday: boolean; holiday: any }> {
    return fetchApi(`/api/admin/calendar/check-date?date=${date}&division=${division}`);
  },

  // Events Methods
  async getEvents(month?: string, year?: number, division?: string, eventType?: string): Promise<any[]> {
    const params = new URLSearchParams();
    if (month) params.append("month", month);
    if (year) params.append("year", String(year));
    if (division) params.append("division", division);
    if (eventType) params.append("event_type", eventType);
    return fetchApi(`/api/admin/events?${params.toString()}`);
  },

  async createEvent(data: any): Promise<any> {
    return fetchApi("/api/admin/events", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  async updateEvent(id: string, data: any): Promise<any> {
    return fetchApi(`/api/admin/events/${id}`, {
      method: "PUT",
      body: JSON.stringify(data)
    });
  },

  async deleteEvent(id: string): Promise<any> {
    return fetchApi(`/api/admin/events/${id}`, {
      method: "DELETE"
    });
  },

  async getActiveEvents(date: string, uid: string): Promise<any[]> {
    return fetchApi(`/api/admin/events/active?date=${date}&uid=${uid}`);
  },

  // Special Statuses Methods
  async getSpecialStatuses(uid?: string, month?: string, year?: number): Promise<any[]> {
    const params = new URLSearchParams();
    if (uid) params.append("uid", uid);
    if (month) params.append("month", month);
    if (year) params.append("year", String(year));
    return fetchApi(`/api/admin/teacher-special-statuses?${params.toString()}`);
  },

  async createSpecialStatus(data: {
    uid: string;
    date_start: string;
    date_end: string;
    status_type: string;
    title: string;
    score_effect: string;
    notes?: string;
  }): Promise<any> {
    return fetchApi("/api/admin/teacher-special-statuses", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  async updateSpecialStatus(id: string, data: {
    date_start: string;
    date_end: string;
    status_type: string;
    title: string;
    score_effect: string;
    notes?: string;
  }): Promise<any> {
    return fetchApi(`/api/admin/teacher-special-statuses/${id}`, {
      method: "PUT",
      body: JSON.stringify(data)
    });
  },

  async deleteSpecialStatus(id: string): Promise<any> {
    return fetchApi(`/api/admin/teacher-special-statuses/${id}`, {
      method: "DELETE"
    });
  },

  // Verification Methods
  async getCheckoutVerifications(status = "pending"): Promise<any[]> {
    return fetchApi(`/api/admin/checkout-verifications?status=${status}`);
  },

  async verifyCheckoutLocation(attendanceId: string, status: "approved" | "rejected", notes?: string): Promise<any> {
    return fetchApi(`/api/admin/checkout-verifications/${attendanceId}`, {
      method: "PUT",
      body: JSON.stringify({ status, notes })
    });
  },

  getAbsoluteImageUrl(relativeUrl: string | undefined | null): string {
    if (!relativeUrl) return "";
    if (relativeUrl.startsWith("http") || relativeUrl.startsWith("data:")) return relativeUrl;
    return `${API_BASE}${relativeUrl}`;
  }
};
