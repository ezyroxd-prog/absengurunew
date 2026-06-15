import React, { useState, useRef, useEffect } from "react";
import { 
  Upload, 
  ShieldCheck, 
  AlertCircle, 
  Image, 
  Loader2, 
  Camera, 
  RefreshCw, 
  CameraOff, 
  CheckCircle, 
  X,
  User
} from "lucide-react";
import { 
  extractFaceDescriptorFromImage, 
  loadFaceApiModels,
  validateFaceDescriptor
} from "../../services/faceRecognitionService";

export interface FaceEnrollmentUploaderProps {
  onVerified: (descriptor: number[], file: File, previewUrl: string) => void;
  onValidationChange?: (isValid: boolean) => void;
  isEditMode?: boolean;
}

export const FaceEnrollmentUploader: React.FC<FaceEnrollmentUploaderProps> = ({
  onVerified,
  onValidationChange,
  isEditMode = false,
}) => {
  const [activeTab, setActiveTab] = useState<"camera" | "upload">("camera");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [status, setStatus] = useState<"idle" | "loading_models" | "detecting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [descriptor, setDescriptor] = useState<number[] | null>(null);

  // Camera states
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isCameraLoading, setIsCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isCaptured, setIsCaptured] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean raw object URLs when unmounted
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Clean stream on unmount or stream change
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraStream]);

  // Sync camera stream to video element when camera is active and video element mounts
  useEffect(() => {
    if (isCameraActive && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch((err) => {
        console.warn("Gagal memulai video stream:", err);
      });
    }
  }, [isCameraActive, cameraStream]);

  // Monitor camera stream track & stop on unmount
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Launch camera stream
  const startCamera = async (mode = facingMode) => {
    setIsCameraLoading(true);
    setCameraError("");
    setErrorMessage("");
    setStatus("idle");
    
    // Stop any existing stream
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }

    let stream: MediaStream | null = null;
    let lastError: any = null;

    // Resilient fallback strategy matching guru/home/page.tsx
    const constraintOptions = [
      {
        video: { facingMode: mode }
      },
      {
        video: true
      }
    ];

    for (const constraints of constraintOptions) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (stream) break; // Found a working configuration
      } catch (err) {
        console.warn(`getUserMedia failed with constraints:`, constraints, err);
        lastError = err;
      }
    }

    if (stream) {
      try {
        setCameraStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch((err) => console.warn("Error playing video stream:", err));
        }
        setIsCameraActive(true);
        setIsCaptured(false);
      } catch (err: any) {
        console.error("Error setting video srcObject:", err);
        setCameraError(`Gagal menampilkan stream kamera: ${err.message || err.name}`);
        setIsCameraActive(false);
      } finally {
        setIsCameraLoading(false);
      }
    } else {
      console.error("All camera constraints failed. Last error:", lastError);
      
      let errMsg = "Gagal mengakses kamera.";
      if (lastError) {
        if (lastError.name === "NotAllowedError" || lastError.name === "PermissionDeniedError") {
          errMsg = "Izin kamera ditolak. Aktifkan izin kamera di browser.";
        } else if (lastError.name === "NotReadableError" || lastError.name === "TrackStartError") {
          errMsg = "Kamera sedang digunakan oleh aplikasi/tab lain. Tutup aplikasi/tab lain dan coba lagi.";
        } else if (lastError.name === "NotFoundError" || lastError.name === "DevicesNotFoundError") {
          errMsg = "Kamera tidak ditemukan pada perangkat Anda.";
        } else {
          errMsg = `Kamera gagal terhubung: ${lastError.message || lastError.name || "Kesalahan tidak dikenal"}`;
        }
      }
      setCameraError(errMsg);
      setIsCameraActive(false);
      setIsCameraLoading(false);
    }
  };

  // Switch facing camera (front <-> back)
  const toggleFacingMode = () => {
    const nextMode = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextMode);
    if (isCameraActive) {
      startCamera(nextMode);
    }
  };

  // Switch tabs
  const handleTabClick = (tab: "camera" | "upload") => {
    if (activeTab === tab) return;
    
    stopCamera();
    setActiveTab(tab);
    
    // Clear temporary data on tab switch
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl("");
    setStatus("idle");
    setErrorMessage("");
    setDescriptor(null);
    setIsCaptured(false);
    setCameraError("");
  };

  // Capture current stream view
  const capturePhoto = () => {
    if (!videoRef.current || !isCameraActive) return;

    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      // We do NOT mirror the actual pixels in the canvas.
      // This ensures the face descriptor matches the un-mirrored live camera stream.
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `captured_wajah_${Date.now()}.jpg`, { type: "image/jpeg" });
        setSelectedFile(file);
        
        if (previewUrl && previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(previewUrl);
        }
        
        const localUrl = URL.createObjectURL(file);
        setPreviewUrl(localUrl);
        setIsCaptured(true);
        setStatus("idle");
        setErrorMessage("");
        setDescriptor(null);
        
        // Auto stop camera on freeze capture to release hardware lens
        stopCamera();
      }
    }, "image/jpeg", 0.95);
  };

  // Recover back to live streaming from snapshot capture
  const handleRetryCapture = () => {
    setIsCaptured(false);
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl("");
    setStatus("idle");
    setErrorMessage("");
    setDescriptor(null);
    startCamera();
  };

  // Manage file upload picker
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setStatus("idle");
      setErrorMessage("");
      setDescriptor(null);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  // Sync validation status with form parent
  useEffect(() => {
    if (onValidationChange) {
      const isValid = status === "success" && descriptor !== null && validateFaceDescriptor(descriptor);
      onValidationChange(isValid);
    }
  }, [status, descriptor, onValidationChange]);

  // Execute extraction face verification
  const handleVerifyFace = async () => {
    if (!selectedFile || !previewUrl) return;

    setStatus("loading_models");
    setErrorMessage("");

    try {
      // 1. Load models
      try {
        await loadFaceApiModels();
      } catch (err: any) {
        setStatus("error");
        setErrorMessage("Model pengenalan wajah belum siap. Tunggu beberapa saat.");
        return;
      }

      setStatus("detecting");

      // Small delay to let loading spinner render
      await new Promise((resolve) => setTimeout(resolve, 300));

      // 2. Load into HTMLImageElement
      const img = new window.Image();
      img.src = previewUrl;
      img.crossOrigin = "anonymous";
      
      img.onload = async () => {
        try {
          const desc = await extractFaceDescriptorFromImage(img);
          if (!validateFaceDescriptor(desc)) {
            setStatus("error");
            setErrorMessage("Descriptor wajah gagal dibuat. Coba ulangi foto.");
            return;
          }
          setDescriptor(desc);
          setStatus("success");
          onVerified(desc, selectedFile, previewUrl);
        } catch (err: any) {
          setStatus("error");
          const msg = err.message || "";
          
          // Strict Indonesian Error mapping as specified in instructions
          if (msg.includes("Wajah tidak terdeteksi")) {
            setErrorMessage("Wajah tidak terdeteksi. Pastikan wajah terlihat jelas.");
          } else if (msg.includes("hanya boleh berisi satu")) {
            setErrorMessage("Foto hanya boleh berisi satu wajah.");
          } else if (msg.includes("Descriptor wajah gagal dibuat") || msg.includes("gagal dibuat")) {
            setErrorMessage("Descriptor wajah gagal dibuat. Coba ulangi foto.");
          } else if (msg.includes("Model pengenalan wajah belum siap")) {
            setErrorMessage("Model pengenalan wajah belum siap. Tunggu beberapa saat.");
          } else {
            setErrorMessage("Wajah tidak terdeteksi. Pastikan wajah terlihat jelas.");
          }
        }
      };

      img.onerror = () => {
        setStatus("error");
        setErrorMessage("Wajah tidak terdeteksi. Pastikan wajah terlihat jelas.");
      };

    } catch (err: any) {
      console.error("Verification breakdown error: ", err);
      setStatus("error");
      setErrorMessage("Descriptor wajah gagal dibuat. Coba ulangi foto.");
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case "loading_models":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Memuat Model AI...
          </span>
        );
      case "detecting":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Mendeteksi Wajah...
          </span>
        );
      case "success":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
            <ShieldCheck className="w-4 h-4" />
            Wajah Terverifikasi ✓
          </span>
        );
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-600 border border-rose-100">
            <AlertCircle className="w-4 h-4" />
            Gagal Diverifikasi
          </span>
        );
      case "idle":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-500 border border-slate-100">
            Belum Diverifikasi
          </span>
        );
    }
  };

  return (
    <div className="space-y-4" id="face_enrollment_uploader_container">
      {/* Title Section */}
      <div className="border border-slate-100 p-5 rounded-2xl bg-white shadow-sm space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800 font-sans">Pendaftaran Wajah Guru</h4>
          <p className="text-[11px] text-slate-400 mt-0.5">Daftarkan wajah guru untuk digunakan saat absensi check-in dan check-out.</p>
        </div>

        {/* Method Switcher Tab */}
        <div className="flex bg-slate-50 p-1.5 rounded-xl border border-slate-200/60">
          <button
            type="button"
            onClick={() => handleTabClick("camera")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all text-center cursor-pointer ${
              activeTab === "camera" 
                ? "bg-primary-navy text-white shadow-sm" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Ambil dari Kamera
          </button>
          <button
            type="button"
            onClick={() => handleTabClick("upload")}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all text-center cursor-pointer ${
              activeTab === "upload" 
                ? "bg-primary-navy text-white shadow-sm" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Upload Foto
          </button>
        </div>

        {/* Tab Content 1: Live Capture face-api enrollment */}
        {activeTab === "camera" && (
          <div className="space-y-4">
            {cameraError && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-2 text-rose-800 text-xs font-semibold font-sans">
                <CameraOff className="w-4 h-4 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Viewfinder box container */}
            <div className="relative border border-slate-200 bg-slate-900 rounded-2xl aspect-[4/3] w-full max-w-sm mx-auto overflow-hidden shadow-inner flex flex-col items-center justify-center text-center">
              
              {/* Active Video Stream Feed */}
              {isCameraActive && !isCaptured && (
                <div className="absolute inset-0 w-full h-full">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={() => {
                      if (videoRef.current) {
                        videoRef.current.play().catch((err) => {
                          console.warn("Play inside onLoadedMetadata failed:", err);
                        });
                      }
                    }}
                    className="w-full h-full object-cover"
                    style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
                  />
                  
                  {/* Face Guide Scanner overlay */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-[180px] h-[180px] sm:w-[200px] sm:h-[200px] rounded-full border-2 border-dashed border-gold-accent animate-pulse relative">
                      <div className="absolute inset-0 rounded-full border-2 border-white/20" />
                    </div>
                  </div>

                  {/* Orientation Switcher lens */}
                  <div className="absolute top-3 right-3 z-10">
                    <button
                      type="button"
                      onClick={toggleFacingMode}
                      className="p-2 sm:p-2.5 bg-slate-900/70 border border-white/25 hover:bg-slate-900/90 text-white rounded-full transition-colors cursor-pointer"
                      title="Kamera Depan / Belakang"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Frozen snapshot preview after capture */}
              {isCaptured && previewUrl && (
                <div className="absolute inset-0 w-full h-full">
                  <img
                    src={previewUrl}
                    alt="Captured portrait preview"
                    className="w-full h-full object-cover"
                    style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
                  />
                  {status === "success" && (
                    <div className="absolute inset-0 bg-emerald-950/10 border-4 border-emerald-500 rounded-2xl" />
                  )}
                </div>
              )}

              {/* Not loaded/inactive placeholder view */}
              {!isCameraActive && !isCaptured && (
                <div className="p-6 flex flex-col items-center justify-center space-y-3">
                  <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center text-white/50 border border-white/10">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div className="text-white text-xs font-semibold">Kamera Belum Aktif</div>
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    disabled={isCameraLoading}
                    className="px-4 py-2 bg-gold-accent hover:bg-opacity-90 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md uppercase tracking-wider"
                  >
                    {isCameraLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Membuka...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5" />
                        <span>Nyalakan Kamera</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Viewfinder helper text instruction & Capture trigger buttons */}
            {isCameraActive && !isCaptured && (
              <div className="flex flex-col items-center gap-3">
                <span className="text-[11px] text-slate-500 font-medium text-center bg-slate-100/50 px-3 py-1 rounded-full border border-slate-200/55">
                  Minta guru menghadap kamera dengan pencahayaan yang cukup.
                </span>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="px-6 py-2.5 bg-primary-navy text-white text-xs font-bold rounded-xl shadow-lg hover:bg-opacity-95 cursor-pointer flex items-center gap-2 active:scale-95 transition-all uppercase tracking-wider"
                >
                  <Camera className="w-4 h-4 text-gold-accent" />
                  Ambil Foto
                </button>
              </div>
            )}

            {/* Frozen captured preview control buttons */}
            {isCaptured && previewUrl && (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRetryCapture}
                  className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Ulangi
                </button>

                {status !== "success" && (
                  <button
                    type="button"
                    onClick={handleVerifyFace}
                    disabled={status === "loading_models" || status === "detecting"}
                    className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold rounded-xl bg-gold-accent hover:bg-opacity-95 text-white cursor-pointer shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {(status === "loading_models" || status === "detecting") ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Mendeteksi...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verifikasi Wajah</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 2: Standard JPG/PNG File upload */}
        {activeTab === "upload" && (
          <div className="space-y-4">
            <div className="relative group border-2 border-dashed border-slate-200 hover:border-primary-navy/40 rounded-2xl p-4 bg-[#FAF9F5] transition-all flex flex-col items-center justify-center min-h-[180px] text-center">
              {previewUrl ? (
                <div className="relative w-full max-w-[200px] aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt="Upload preview portrait"
                    className="w-full h-full object-cover"
                  />
                  {status === "success" && (
                    <div className="absolute inset-0 bg-emerald-950/10 border-4 border-emerald-500 rounded-xl" />
                  )}
                </div>
              ) : (
                <div 
                  className="flex flex-col items-center justify-center p-3 cursor-pointer w-full" 
                  onClick={triggerFileSelect}
                >
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-2.5">
                    <Image className="w-6 h-6 text-slate-400 group-hover:text-primary-navy transition-colors" />
                  </div>
                  <p className="text-xs font-semibold text-slate-600">Klik untuk memilih foto wajah</p>
                  <p className="text-[10px] text-slate-400 mt-1">Format JPG, PNG, atau WEBP</p>
                </div>
              )}

              {previewUrl && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={triggerFileSelect}
                    className="text-xs px-3 py-1.5 font-bold rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all cursor-pointer shadow-sm"
                  >
                    Ganti Foto Wajah
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
                id="face_api_file_picker"
              />
            </div>

            {/* Verification trigger for Upload method */}
            {previewUrl && status !== "success" && status !== "loading_models" && status !== "detecting" && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleVerifyFace}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-gold-accent hover:bg-opacity-95 text-white hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Verifikasi Wajah
                </button>
              </div>
            )}
          </div>
        )}

        {/* Dynamic Status / Progress Indicators */}
        {(status !== "idle" || previewUrl) && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 flex-wrap gap-2 text-xs">
            <span className="font-semibold text-slate-500">Status Verifikasi:</span>
            {getStatusBadge()}
          </div>
        )}

        {/* Dynamic Help Alerts / Errors / Success logs */}
        {status === "success" && (
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs border border-emerald-100 font-sans space-y-0.5 animate-fade-in animate-duration-300">
            <p className="font-bold">Verifikasi wajah berhasil. Data wajah siap digunakan untuk absensi.</p>
            <p className="text-[10.5px] text-emerald-600">✓ Descriptor: 128 titik wajah berhasil dibuat</p>
            <p className="text-[10.5px] text-emerald-600">✓ Foto siap digunakan untuk absensi wajah</p>
          </div>
        )}

        {status === "error" && (
          <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs border border-rose-100 font-sans font-medium animate-fade-in">
            {errorMessage}
          </div>
        )}

        {/* Quality Guide Guidelines block */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-1.5">
          <p className="text-xs font-bold text-slate-750 font-sans">Tips agar wajah mudah dikenali:</p>
          <ul className="text-[10px] sm:text-[11px] text-slate-500 space-y-1 leading-relaxed list-disc pl-4 font-sans uppercase tracking-wider font-semibold">
            <li>Wajah menghadap kamera</li>
            <li>Cahaya cukup terang</li>
            <li>Tidak memakai masker</li>
            <li>Tidak terlalu jauh dari kamera</li>
            <li>Tidak blur</li>
            <li>Hanya satu orang dalam frame</li>
            <li>Hindari foto terlalu miring atau gelap</li>
          </ul>
          {isEditMode && (
            <p className="text-[10px] text-amber-600 leading-relaxed font-bold font-sans mt-2">
              * Jika foto wajah diganti, data verifikasi absensi guru akan menggunakan foto terbaru.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
