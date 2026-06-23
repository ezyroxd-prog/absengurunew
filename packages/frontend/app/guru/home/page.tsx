"use client";

import React, { useState, useEffect, useRef } from "react";
import { SchoolLogo } from "../../../components/SchoolLogo";
import { useAuth } from "../../../context/authContext";
import { useRouter } from "next/navigation";
import { 
  getIndonesianFullDate, 
  getJakartaTimeString, 
  getJakartaDateString,
  timeStringToMinutes
} from "../../../utils/dateUtils";
import { 
  getCurrentCoordinates, 
  validateTeacherDivisionLocation,
  Coordinates
} from "../../../utils/geoUtils";
import { 
  loadFaceApiModels, 
  extractFaceDescriptor, 
  verifyFace, 
  extractFaceDescriptorFromFile 
} from "../../../services/faceService";
import { api } from "../../../services/api";
import { AttendanceRecord } from "../../../types";
import { SCHOOL_CONFIG } from "../../../config/school";
import { 
  LogOut, 
  Clock, 
  Camera, 
  CameraOff, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  RefreshCw, 
  UserCheck, 
  Calendar, 
  Award,
  ChevronRight,
  ShieldAlert,
  Upload
} from "lucide-react";

export default function GuruHomePage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  // Date and Time State
  const [time, setTime] = useState<string>("");
  const [dateStr, setDateStr] = useState<string>("");

  // Attendance Records for Today
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [loadingRecord, setLoadingRecord] = useState<boolean>(true);

  // Camera & Face recognition management states
  const [modelsLoaded, setModelsLoaded] = useState<boolean>(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  
  // Processing & Scanning status indicators
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [statusType, setStatusType] = useState<"info" | "loading" | "success" | "error" | "">("");

  // Modal Control States
  const [successModal, setSuccessModal] = useState<{
    show: boolean;
    type: "in" | "out";
    time: string;
    status: string;
    location: string;
    face: string;
  } | null>(null);

  const [failedModal, setFailedModal] = useState<{
    show: boolean;
    title: string;
    details: string;
  } | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Holiday states
  const [isHoliday, setIsHoliday] = useState<boolean>(false);
  const [holidayTitle, setHolidayTitle] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Real-time Clock loop
  useEffect(() => {
    setTime(getJakartaTimeString());
    setDateStr(getIndonesianFullDate());
    
    const interval = setInterval(() => {
      setTime(getJakartaTimeString());
      setDateStr(getIndonesianFullDate());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch teacher's record for today
  const loadTodayAttendance = async () => {
    if (!user) return;
    setLoadingRecord(true);
    try {
      const today = getJakartaDateString();
      const records = await api.getDailyAttendance(today);
      const personal = records.find(r => r.uid === user.uid) || null;
      setTodayRecord(personal);

      // Fetch calendar holiday info
      const calRes = await api.checkCalendarDate(today, user.division || "sd");
      setIsHoliday(calRes.is_holiday);
      setHolidayTitle(calRes.holiday?.title || "");
    } catch (e) {
      console.error("Gagal memuat status absensi hari ini:", e);
    } finally {
      setLoadingRecord(false);
    }
  };

  useEffect(() => {
    loadTodayAttendance();
    
    // Proactively preload Face API Models on load
    const doPreload = async () => {
      try {
        await loadFaceApiModels();
        setModelsLoaded(true);
      } catch (err: any) {
        setModelsError(err.message || "Model gagal dimuat");
      }
    };
    doPreload();

    // Auto-request camera and GPS permissions immediately on page load
    const requestInitialPermissions = async () => {
      // 1. Proactively request GPS permission to trigger permission dialog and cache it
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            console.log("GPS permission pre-authorized on mount:", pos.coords.latitude, pos.coords.longitude);
          },
          (err) => {
            console.warn("Proactive GPS permission request denied/failed:", err);
          },
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
        );
      }

      // 2. Proactively start the camera (triggers camera permission dialog if not yet granted)
      await startCamera();
    };

    if (user) {
      requestInitialPermissions();
    }
  }, [user]);

  // Handle Camera toggling
  const startCamera = async () => {
    setStatusType("loading");
    setStatusMessage("Menghubungkan kamera...");
    try {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      
      let stream: MediaStream | null = null;
      let lastError: any = null;

      // Resilient fallback strategy for media constraints
      const constraintOptions = [
        {
          video: { facingMode }
        },
        {
          video: true
        }
      ];

      for (const constraints of constraintOptions) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch (err) {
          console.warn("getUserMedia failed with constraints:", constraints, err);
          lastError = err;
        }
      }

      if (stream) {
        setCameraStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsCameraActive(true);
        setStatusType("");
        setStatusMessage("");
      } else {
        throw lastError || new Error("Semua setelan kamera gagal.");
      }
    } catch (err: any) {
      console.error("Permission camera error:", err);
      setStatusType("error");
      
      let errMsg = "Gagal mengakses kamera. Mohon berikan izin kamera.";
      if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        errMsg = "Kamera sedang digunakan oleh aplikasi/tab lain. Tutup aplikasi/tab lain dan coba lagi.";
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        errMsg = "Kamera tidak ditemukan pada perangkat Anda.";
      }
      setStatusMessage(errMsg);
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (isCameraActive) {
      startCamera();
    }
  }, [facingMode]);

  // Clean stream on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Sync stream to video element when it mounts/is active
  useEffect(() => {
    if (isCameraActive && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [isCameraActive, cameraStream]);

  // MAIN FACE AND GPS ATTENDANCE ACTION FLOW
  const handleAttendanceProcess = async (liveDescriptor: number[], preFetchedCoords?: Coordinates) => {
    if (!user) return;

    try {
      // 1. Verify face descriptor
      setStatusType("loading");
      setStatusMessage("Memverifikasi wajah...");
      
      if (!user.face_descriptor) {
        throw new Error("Wajah terdaftar tidak ditemukan di database. Hubungi admin untuk mendaftarkan foto wajah Anda.");
      }

      const { verified, distance: faceDistance } = verifyFace(liveDescriptor, user.face_descriptor);
      const faceResult = { verified, distance: faceDistance };
      console.log("FACE VERIFIED:", faceResult);
      
      if (!verified) {
        setFailedModal({
          show: true,
          title: "Verifikasi Gagal",
          details: "Wajah tidak dikenali, hubungi admin untuk ubah status"
        });
        setStatusType("error");
        setStatusMessage("Wajah tidak dikenali.");
        return;
      }

      // 2. Request Location GPS Validation
      let coords = preFetchedCoords;
      if (!coords) {
        setStatusMessage("Mengambil lokasi GPS...");
        try {
          coords = await getCurrentCoordinates();
        } catch (err: any) {
          setFailedModal({
            show: true,
            title: "Gagal Mengambil Lokasi",
            details: "Gagal mengambil lokasi. Aktifkan GPS dan izin lokasi."
          });
          setStatusType("error");
          setStatusMessage("Gagal mengambil lokasi GPS.");
          return;
        }
      }
      
      const currentLocation = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy
      };
      console.log("GPS LOCATION:", currentLocation);

      // 3. Geofencing validation based on teacher division
      setStatusMessage("Menganalisis wilayah geofencing...");
      const geofenceResult = validateTeacherDivisionLocation(
        user.division || "sd",
        coords.latitude,
        coords.longitude
      );
      console.log("GEOFENCE RESULT:", geofenceResult);

      // 4. Save to Database
      const isCheckOut = todayRecord && todayRecord.check_in_time && !todayRecord.check_out_time;
      const attendancePayload = {
        uid: user.uid,
        lat: coords.latitude,
        lng: coords.longitude,
        faceVerified: true,
        isWithinGeo: geofenceResult.isWithinArea
      };
      console.log("SAVING ATTENDANCE:", attendancePayload);

      setStatusMessage("Menyimpan absensi...");
      let recordTime = "";
      let recordStatus = "";
      let finalLocationLabel = "";

      if (isCheckOut) {
        const res = await api.checkOut(
          user.uid,
          coords.latitude,
          coords.longitude,
          true,
          geofenceResult.isWithinArea
        );
        recordTime = res.check_out_time;
        recordStatus = "tepat_waktu";
        
        if (res.location_status === "valid_division_location" || res.location_status === "valid_alkarim_location") {
          finalLocationLabel = "Dalam Area Sekolah/Divisi ✓";
        } else if (res.location_status === "valid_event_location") {
          finalLocationLabel = `Lokasi Kegiatan: ${res.event_title || 'Resmi'}`;
        } else if (res.checkout_verification_status === "pending") {
          finalLocationLabel = "Perlu Verifikasi Admin (Luar Area)";
        } else {
          finalLocationLabel = "Luar Area";
        }
      } else {
        const checkInRes = await api.checkIn(
          user.uid,
          coords.latitude,
          coords.longitude,
          true,
          geofenceResult.isWithinArea
        );
        recordTime = checkInRes.check_in_time;
        recordStatus = checkInRes.status;
        
        if (checkInRes.location_status === "valid_event_location") {
          finalLocationLabel = `Lokasi Kegiatan: ${checkInRes.event_title || 'Resmi'}`;
        } else {
          finalLocationLabel = "Dalam Area Divisi ✓";
        }
      }

      console.log("ATTENDANCE SAVED SUCCESSFULLY");

      // 5. Trigger Success Modal
      stopCamera();
      setStatusType("success");
      setStatusMessage("Absensi berhasil disimpan");

      let successStatusLabel = "";
      if (recordStatus === "piket_libur") {
        successStatusLabel = "Piket Hari Libur";
      } else if (recordStatus === "tepat_waktu") {
        successStatusLabel = "Tepat Waktu";
      } else if (recordStatus === "terlambat") {
        successStatusLabel = "Terlambat";
      } else {
        successStatusLabel = "Hadir";
      }

      setSuccessModal({
        show: true,
        type: isCheckOut ? "out" : "in",
        time: recordTime,
        status: successStatusLabel,
        location: finalLocationLabel,
        face: "Terverifikasi ✓"
      });

      // Reload today logs
      await loadTodayAttendance();

    } catch (err: any) {
      console.error("Attendance process failed:", err);
      setFailedModal({
        show: true,
        title: "Absensi Gagal",
        details: err.message || "Terjadi kesalahan sistem saat memproses absensi."
      });
      setStatusType("error");
      setStatusMessage(err.message || "Gagal absen.");
    }
  };

  /**
   * Action trigger from live camera frame detection
   */
  const handleLiveCameraScan = async () => {
    if (!videoRef.current) return;
    setStatusType("loading");
    setStatusMessage("Mulai deteksi wajah & GPS...");
    
    try {
      // Start fetching GPS coordinates in background
      const gpsPromise = getCurrentCoordinates().catch(err => {
        return { error: err };
      });

      // Extract descriptor from the video stream
      setStatusMessage("Mendeteksi wajah dari kamera...");
      const faceResult = await extractFaceDescriptor(videoRef.current);
      
      // Wait for GPS lookup to finish
      setStatusMessage("Menunggu lokasi GPS...");
      const gpsResult = await gpsPromise;

      if (gpsResult && 'error' in gpsResult) {
        throw (gpsResult as any).error;
      }

      await handleAttendanceProcess(faceResult.descriptor, gpsResult as Coordinates);
    } catch (err: any) {
      console.error("Live detection/GPS error:", err);
      // Determine if error is location-related
      if (err.message && (err.message.includes("lokasi") || err.message.includes("GPS") || err.message.includes("Geolocation"))) {
        setFailedModal({
          show: true,
          title: "Gagal Mengambil Lokasi",
          details: err.message || "Gagal mengambil lokasi. Aktifkan GPS dan izin lokasi."
        });
        setStatusType("error");
        setStatusMessage("Gagal mengambil lokasi GPS.");
      } else {
        setFailedModal({
          show: true,
          title: "Wajah Tidak Terdeteksi",
          details: "Wajah tidak terdeteksi dengan jelas. Pastikan pencahayaan cukup dan posisikan wajah lurus di dalam frame."
        });
        setStatusType("error");
        setStatusMessage("Wajah tidak terdeteksi.");
      }
    }
  };

  /**
   * Action trigger from manual file photo fallback
   */
  const handlePhotoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setStatusType("loading");
    setStatusMessage("Membaca berkas foto & GPS...");
    
    try {
      // Start fetching GPS coordinates in background
      const gpsPromise = getCurrentCoordinates().catch(err => {
        return { error: err };
      });

      // Extract descriptor from the file
      setStatusMessage("Mendeteksi wajah dari foto...");
      const faceResult = await extractFaceDescriptorFromFile(file);

      // Wait for GPS lookup to finish
      setStatusMessage("Menunggu lokasi GPS...");
      const gpsResult = await gpsPromise;

      if (gpsResult && 'error' in gpsResult) {
        throw (gpsResult as any).error;
      }

      await handleAttendanceProcess(faceResult.descriptor, gpsResult as Coordinates);
    } catch (err: any) {
      console.error("Image file scanning/GPS failed:", err);
      // Determine if error is location-related
      if (err.message && (err.message.includes("lokasi") || err.message.includes("GPS") || err.message.includes("Geolocation"))) {
        setFailedModal({
          show: true,
          title: "Gagal Mengambil Lokasi",
          details: err.message || "Gagal mengambil lokasi. Aktifkan GPS dan izin lokasi."
        });
        setStatusType("error");
        setStatusMessage("Gagal mengambil lokasi GPS.");
      } else {
        setFailedModal({
          show: true,
          title: "Kamera / Analisis Berkas Gagal",
          details: err.message || "Wajah tidak terdeteksi pada foto yang diunggah. Gunakan foto selfie setengah badan yang terang."
        });
        setStatusType("error");
        setStatusMessage("Gagal mendeteksi wajah berkas.");
      }
    }
  };

  // Safe manual bypass simulation for easy testing
  const triggerSimulatedSuccessByAdmin = async () => {
    if (!user) return;
    setStatusType("loading");
    setStatusMessage("Memulai simulasi absensi...");
    
    const isCheckOut = todayRecord && todayRecord.check_in_time && !todayRecord.check_out_time;
    
    try {
      let recordTime = "";
      let recordStatus = "";
      if (isCheckOut) {
        const res = await api.checkOut(
          user.uid,
          SCHOOL_CONFIG.latitude,
          SCHOOL_CONFIG.longitude,
          true,
          true
        );
        recordTime = res.check_out_time;
        recordStatus = "tepat_waktu";
      } else {
        const res = await api.checkIn(
          user.uid,
          SCHOOL_CONFIG.latitude,
          SCHOOL_CONFIG.longitude,
          true,
          true
        );
        recordTime = res.check_in_time;
        recordStatus = res.status;
      }
      
      setSuccessModal({
        show: true,
        type: isCheckOut ? "out" : "in",
        time: recordTime,
        status: recordStatus === "tepat_waktu" ? "Tepat Waktu" : "Terlambat",
        location: "Dalam Area Sekolah (Simulasi GPS)",
        face: "Terverifikasi ✓ (Simulasi)"
      });
      setStatusType("success");
      setStatusMessage("Absensi simulasi berhasil!");
      await loadTodayAttendance();
    } catch (err: any) {
      setStatusType("error");
      setStatusMessage(err.message || "Simulasi gagal.");
    }
  };

  const handleLogoutAction = () => {
    setConfirmModal({
      show: true,
      title: "Keluar dari Sistem",
      message: "Apakah Anda yakin ingin keluar dari sistem?",
      onConfirm: async () => {
        try {
          await logout();
        } catch (err) {
          console.error("Gagal logout:", err);
        }
      }
    });
  };

  // Determine current main attendance state UI helper
  const hasCheckedIn = !!todayRecord?.check_in_time;
  const hasCheckedOut = !!todayRecord?.check_out_time;

  return (
    <div className="min-h-screen bg-background-cream pb-24 flex flex-col items-center">
      {/* Dynamic Header Navbar */}
      <header className="w-full max-w-md bg-primary-navy text-white px-5 py-4 flex items-center justify-between shadow-lg sticky top-0 z-40">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center p-1.5 shadow-md">
            <SchoolLogo size={36} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white leading-none">AbsenGuru</h1>
            <p className="text-[9px] uppercase tracking-widest text-gold-accent font-bold mt-1">Sekolah Alam Al-Karim</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button 
            onClick={handleLogoutAction}
            className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-full transition-colors active:scale-95"
            title="Keluar"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="w-full max-w-md px-5 mt-6 space-y-6 flex-1">
        
        {/* Holiday Banner */}
        {isHoliday && (
          <div className="bg-amber-50 border border-amber-200 rounded-[24px] p-4 flex items-start gap-3 shadow-sm font-sans animate-[fadeIn_0.2s_ease-out] w-full">
            <Calendar className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-left">
              <h4 className="text-xs font-bold text-amber-800">
                Hari Libur: {holidayTitle || "Libur Sekolah"}
              </h4>
              <p className="text-[11px] text-amber-700 mt-0.5 font-medium leading-relaxed">
                Hari ini adalah hari libur. Absensi tidak wajib dan tidak memengaruhi skor.
              </p>
            </div>
          </div>
        )}

        {/* Assalamu'alaikum Greeting Card */}
        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-primary-navy/5 relative overflow-hidden flex items-start justify-between" id="guru_home_greeting">
          <div className="z-10 flex-1">
            <h2 className="text-gold-accent text-sm font-semibold italic">Assalamu’alaikum,</h2>
            <p className="text-2xl font-bold mt-1 text-primary-navy tracking-tight leading-tight">
              Bapak/Ibu {user?.full_name}
            </p>
            <div className="inline-block mt-1 px-2.5 py-0.5 bg-gold-accent/10 border border-gold-accent/20 rounded-full text-[10px] font-bold text-gold-accent uppercase">
              Divisi: {user?.division_label || (user?.division ? user.division.toUpperCase() : "SD")}
            </div>
            <p className="text-slate-500 text-xs mt-2 leading-relaxed font-medium">
              {hasCheckedOut 
                ? "Seluruh rangkaian tugas absensi hari ini telah selesai." 
                : hasCheckedIn 
                ? "Mari selesaikan hari kerja Anda dengan absen keluar." 
                : "Selamat beraktifitas! Pastikan Anda berada dalam radius sekolah untuk melakukan absensi hari ini."
              }
            </p>
          </div>
          
          <div className="flex-shrink-0 ml-3.5 relative z-10">
            {user?.photo_url ? (
              <img 
                src={api.getAbsoluteImageUrl(user.photo_url)} 
                alt="Profil Guru" 
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full border-2 border-gold-accent object-cover shadow-sm transition-transform hover:scale-105"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-gold-accent/10 border-2 border-gold-accent flex items-center justify-center text-gold-accent font-bold text-lg">
                {user?.full_name?.charAt(0) || "G"}
              </div>
            )}
          </div>
        </div>

        {/* Clock Card */}
        <div className="bg-white rounded-[24px] p-5 shadow-sm border border-slate-100 flex items-center justify-between" id="guru_home_clock_section">
          <div className="flex items-center gap-4">
            <div className="text-3xl font-mono font-bold text-primary-navy tracking-tight tabular-nums" id="real-time-clock">
              {time ? time.substring(0, 5) : "--:--"}
            </div>
            <div className="border-l border-slate-200 pl-4 text-left">
              <span className="text-[9px] uppercase text-slate-400 font-bold tracking-widest block">Status Sesi</span>
              <span className={`text-xs font-bold leading-none block mt-0.5 ${hasCheckedOut ? 'text-slate-400' : 'text-green-success'}`}>
                {hasCheckedOut ? "Selesai" : hasCheckedIn ? "Check-Out Terbuka" : "Check-In Terbuka"}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Hari Ini</span>
            <span className="text-xs font-bold text-primary-navy tracking-tight mt-0.5 block">
              {dateStr ? dateStr.replace(/^[A-Za-z]+,?\s?/, "") : "Memuat..."}
            </span>
          </div>
        </div>

        {/* Camera / Scan view finder */}
        <div className="bg-white rounded-[32px] p-5 shadow-sm border border-slate-100 flex flex-col items-center" id="guru_home_camera_section">
          
          {/* Status Alert */}
          {statusType && (
            <div className={`w-full mb-3 px-3 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
              statusType === "loading" ? "bg-slate-50 text-blue-700" :
              statusType === "success" ? "bg-green-50 text-green-700 font-bold" :
              statusType === "error" ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-700"
            }`}>
              {statusType === "loading" && <Loader2 className="w-4 h-4 animate-spin text-primary-navy flex-shrink-0" />}
              {statusType === "success" && <CheckCircle className="w-4 h-4 text-green-success flex-shrink-0" />}
              {statusType === "error" && <XCircle className="w-4 h-4 text-red-danger flex-shrink-0" />}
              <span>{statusMessage}</span>
            </div>
          )}

          {!modelsLoaded && !modelsError && (
            <div className="w-full flex items-center justify-center gap-2 bg-gold-accent/5 text-slate-600 text-xs p-3 rounded-xl mb-3 font-medium border border-gold-accent/20">
              <Loader2 className="w-4 h-4 animate-spin text-gold-accent" />
              <span>Memuat model pengenalan wajah...</span>
            </div>
          )}
          
          {modelsError && (
            <div className="w-full bg-red-50 text-red-danger text-xs p-3 rounded-xl mb-4 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Sistem Pindai Bermasalah:</p>
                <p>{modelsError}</p>
              </div>
            </div>
          )}

          {/* Video element */}
          <div className="w-full aspect-[4/3] bg-slate-950 rounded-2xl relative overflow-hidden mb-4 border-2 border-slate-100">
            {isCameraActive ? (
              <>
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted
                  className="w-full h-full object-cover scale-x-[-1]" 
                  style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
                  id="webcam-stream"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-2 border-dashed border-gold-accent rounded-full opacity-60 flex items-center justify-center relative">
                    <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-4 h-1 bg-gold-accent/40 rounded-full"></div>
                  </div>
                </div>
                <div className="absolute top-0 left-0 w-full h-1 bg-gold-accent shadow-[0_0_15px_#D6A437] opacity-60 animate-[pulse_1.5s_infinite]"></div>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 text-center p-6 bg-slate-950">
                <CameraOff className="w-10 h-10 text-slate-700 mb-2" />
                <p className="text-xs font-sans text-slate-500">Kamera dinonaktifkan.</p>
                <button 
                  onClick={startCamera}
                  className="mt-3.5 text-xs font-bold py-2.5 px-4 bg-primary-navy text-white rounded-xl hover:bg-opacity-95 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 shadow-sm"
                  id="activate-camera-btn"
                >
                  <Camera className="w-3.5 h-3.5 text-gold-accent" />
                  Hubungkan Kamera
                </button>
              </div>
            )}
          </div>

          <div className="text-[10px] text-slate-400 font-bold text-center mb-4 uppercase tracking-widest">
            Gunakan pencahayaan yang cukup dan lepaskan kacamata
          </div>

          <div className="w-full grid grid-cols-2 gap-3" id="camera_action_controls">
            <button
              onClick={() => setFacingMode(prev => prev === "user" ? "environment" : "user")}
              disabled={!isCameraActive}
              className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 font-sans font-semibold text-slate-700 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all active:scale-95 border border-slate-100"
              id="toggle-camera-facing-btn"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              Kamera {facingMode === "user" ? "Belakang" : "Depan"}
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={!modelsLoaded}
              className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 font-sans font-semibold text-slate-700 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all active:scale-95 border border-slate-100"
              id="upload-photo-btn"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              Unggah Foto Wajah
            </button>
            <input 
              ref={fileInputRef}
              type="file" 
              accept="image/*" 
              onChange={handlePhotoFileUpload}
              className="hidden" 
            />
          </div>

          {/* MAIN EXECUTION BUTTON */}
          <div className="w-full mt-4">
            {hasCheckedOut ? (
              <div className="w-full text-center py-4 bg-slate-100 text-slate-400 rounded-2xl font-bold select-none text-xs border border-slate-200 uppercase tracking-widest">
                Absensi Hari Ini Selesai
              </div>
            ) : isCameraActive ? (
              <button
                onClick={handleLiveCameraScan}
                disabled={statusType === "loading"}
                className={`w-full py-4 text-white font-bold text-sm tracking-widest uppercase transition-all rounded-2xl shadow-lg cursor-pointer duration-200 transform active:scale-95 flex items-center justify-center gap-2 ${
                  hasCheckedIn 
                    ? "bg-maroon hover:bg-opacity-95 shadow-red-900/10" 
                    : "bg-green-success hover:bg-opacity-95 shadow-green-900/10"
                }`}
                id="main-scan-btn"
              >
                {statusType === "loading" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>MEMPROSES PENGENALAN...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>
                      {isHoliday 
                        ? (hasCheckedIn ? "PINDAI WAJAH & CHECK OUT PIKET" : "SCAN & CATAT PIKET") 
                        : (hasCheckedIn ? "PINDAI WAJAH & CHECK OUT" : "PINDAI WAJAH & CHECK IN")}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={startCamera}
                disabled={!modelsLoaded}
                className="w-full py-4 bg-primary-navy hover:bg-opacity-95 text-white font-bold text-sm tracking-widest rounded-2xl shadow-md cursor-pointer transition-all uppercase flex items-center justify-center gap-2 active:scale-95"
              >
                <span>NYALAKAN KAMERA UNTUK MULAI</span>
              </button>
            )}
          </div>

          {/* Sandbox Testing Simulator */}
          <div className="w-full mt-3 p-3 bg-gold-accent/5 rounded-xl border border-dashed border-gold-accent/20 flex flex-col items-center">
            <span className="text-[9px] text-slate-400 font-mono mb-1 font-semibold">TIPS: Lewati kamera & GPS di platform AI Studio:</span>
            <button
              onClick={triggerSimulatedSuccessByAdmin}
              className="py-1 px-3 bg-gold-accent text-primary-navy text-[9px] uppercase font-bold rounded-lg hover:bg-opacity-90 transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              id="simulated-bypass-btn"
            >
              <UserCheck className="w-3.5 h-3.5" />
              SIMULASI ABSEN BERHASIL ✓
            </button>
          </div>

        </div>

        {/* Attendance Status Card */}
        <div className="bg-white rounded-[24px] p-5 shadow-sm border border-slate-100" id="guru_home_status_card">
          <h4 className="text-xs font-bold text-primary-navy uppercase tracking-wider mb-3">Status Kehadiran Hari Ini</h4>
          
          {loadingRecord ? (
            <div className="flex items-center justify-center py-4 text-xs text-slate-400 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary-navy" />
              <span>Memperbarui status log...</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Jam Absen Masuk</span>
                <span className="font-bold text-slate-800">
                  {todayRecord?.check_in_time ? `${todayRecord.check_in_time} WIB` : "-"}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Jam Absen Keluar</span>
                <span className="font-bold text-slate-800">
                  {todayRecord?.check_out_time ? `${todayRecord.check_out_time} WIB` : "-"}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Status</span>
                {todayRecord?.status ? (
                  <span className={`px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider ${
                    todayRecord.status === "tepat_waktu" ? "bg-green-success/10 text-green-success" :
                    todayRecord.status === "terlambat" ? "bg-yellow-warning/10 text-yellow-warning" :
                    "bg-red-danger/10 text-red-danger"
                  }`}>
                    {todayRecord.status === "tepat_waktu" ? "Tepat Waktu" :
                     todayRecord.status === "terlambat" ? "Terlambat" : "Tidak Hadir"}
                  </span>
                ) : (
                  <span className="font-bold text-slate-400">-</span>
                )}
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Wajah</span>
                <span className={`font-semibold ${todayRecord?.face_verified_in ? "text-green-success" : "text-slate-400"}`}>
                  {todayRecord?.face_verified_in ? "Terverifikasi ✓" : "-"}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Lokasi Geofence</span>
                <span className={`font-semibold ${
                  todayRecord 
                    ? (todayRecord.is_within_area ? "text-green-success" : "text-red-danger")
                    : "text-slate-400"
                }`}>
                  {todayRecord 
                    ? (todayRecord.is_within_area 
                        ? `Dalam Area ${todayRecord.division?.toUpperCase() || user?.division?.toUpperCase() || "SD"} ✓` 
                        : "Di luar area divisi"
                      )
                    : "-"
                  }
                </span>
              </div>
            </div>
          )}
        </div>

      </main>

      {/* MODALS */}
      {successModal?.show && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mb-4 text-green-success border border-green-100">
              <CheckCircle className="w-8 h-8" />
            </div>
            
            <h3 className="text-lg font-bold text-primary-navy">Absensi Berhasil</h3>
            <p className="text-xs text-slate-400 mt-1">Sistem mengenali dan mencatat rekor absensi Anda.</p>

            <div className="w-full bg-slate-50 rounded-2xl p-4.5 my-4 text-xs space-y-2 border border-slate-100 text-left font-sans">
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Absensi</span>
                <span className="font-bold text-slate-800 uppercase tracking-widest">{successModal.type === "in" ? "Masuk (Check In)" : "Keluar (Check Out)"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Jam Catat</span>
                <span className="font-bold text-slate-800">{successModal.time} WIB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Status</span>
                <span className="font-bold text-green-success">{successModal.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Verifikasi Wajah</span>
                <span className="font-semibold text-slate-800">{successModal.face}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Koordinat GPS</span>
                <span className="font-semibold text-slate-800 truncate pl-4 text-right max-w-[180px]" title={successModal.location}>{successModal.location}</span>
              </div>
            </div>

            <button
              onClick={() => setSuccessModal(null)}
              className="w-full py-3.5 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-md hover:bg-opacity-95 transition-all cursor-pointer uppercase tracking-wider active:scale-95"
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {failedModal?.show && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mb-4 text-red-danger border border-red-100">
              <XCircle className="w-8 h-8" />
            </div>
            
            <h3 className="text-lg font-bold text-primary-navy">{failedModal.title}</h3>
            
            <div className="bg-red-50 text-red-700 text-xs rounded-xl p-4 my-4 leading-relaxed text-center w-full border border-red-100">
              {failedModal.details}
            </div>

            <div className="grid grid-cols-2 gap-3 w-full">
              <button
                onClick={() => {
                  setFailedModal(null);
                  startCamera();
                }}
                className="py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer uppercase tracking-wider border border-slate-200 active:scale-95"
              >
                Coba Lagi
              </button>
              
              <a
                href="mailto:tu@alkarim.sch.id?subject=Masalah%20AbsenGuru"
                className="py-3 bg-primary-navy text-white text-xs font-bold rounded-xl shadow hover:bg-opacity-95 transition-all outline-none text-center flex items-center justify-center uppercase tracking-wider active:scale-95"
              >
                Hubungi Admin
              </a>
            </div>
          </div>
        </div>
      )}

      {confirmModal && confirmModal.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 transform scale-100 transition-all duration-300">
            <h3 className="text-lg font-bold text-slate-850 mb-2">{confirmModal.title}</h3>
            <p className="text-sm text-slate-500 mb-6">{confirmModal.message}</p>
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

      {/* BOTTOM FIXED NAVIGATION BAR */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 shadow-[0_-4px_16px_rgba(11,42,91,0.03)] px-6 py-2 flex justify-around max-w-md mx-auto rounded-t-3xl z-40">
        <button 
          onClick={() => router.push("/guru/home")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-primary-navy/10 rounded-full flex items-center justify-center text-primary-navy">
            <Clock className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Beranda</span>
        </button>
        <button 
          onClick={() => router.push("/guru/riwayat")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy">
            <Calendar className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Riwayat</span>
        </button>
        <button 
          onClick={() => router.push("/guru/skor")}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all text-slate-400 hover:text-primary-navy cursor-pointer active:scale-95"
        >
          <div className="w-9 h-9 bg-transparent rounded-full flex items-center justify-center text-slate-400 hover:text-primary-navy">
            <Award className="w-4.5 h-4.5" />
          </div>
          <span className="tracking-wider uppercase text-[8px] font-bold mt-0.5">Skor</span>
        </button>
      </nav>
    </div>
  );
}
