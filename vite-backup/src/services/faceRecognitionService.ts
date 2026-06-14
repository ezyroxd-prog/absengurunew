/**
 * Service for managing face detection and verification using face-api.js
 * loaded from a CDN as window.faceapi for Admin Teacher Enrollment
 */

// Access the global faceapi loaded via CDN
async function waitForFaceApi(timeoutMs = 5000): Promise<any> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const faceapi = (window as any).faceapi;
    if (faceapi) {
      return faceapi;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error("face-api.js belum dimuat dari CDN. Silakan periksa koneksi internet Anda.");
}

let modelsLoaded = false;

/**
 * Loads required face-api.js models from CDN.
 */
export async function loadFaceApiModels(): Promise<void> {
  if (modelsLoaded) return;
  
  const faceapi = await waitForFaceApi();
  const MODEL_URLS = [
    "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model",
    "https://cdn.jsdelivr.net/npm/face-api.js/weights",
    "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights"
  ];
  
  let lastError: any = null;
  for (const url of MODEL_URLS) {
    try {
      console.log(`Mencoba memuat model face-api dari: ${url}`);
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(url),
        faceapi.nets.faceLandmark68Net.loadFromUri(url),
        faceapi.nets.faceRecognitionNet.loadFromUri(url)
      ]);
      modelsLoaded = true;
      console.log(`Model face-api berhasil dimuat dari ${url}`);
      return;
    } catch (error) {
      console.warn(`Gagal memuat model dari ${url}:`, error);
      lastError = error;
    }
  }
  
  throw new Error("Model pengenalan wajah gagal dimuat. Periksa koneksi internet.");
}

/**
 * Receives HTMLImageElement from uploaded photo preview.
 * Returns descriptor as a normal array: Array.from(result[0].descriptor)
 */
export async function extractFaceDescriptorFromImage(imageElement: HTMLImageElement): Promise<number[]> {
  const faceapi = await waitForFaceApi();
  
  try {
    await loadFaceApiModels();
  } catch (err) {
    throw new Error("Model pengenalan wajah belum siap. Tunggu beberapa saat.");
  }
  
  const result = await faceapi.detectAllFaces(imageElement)
    .withFaceLandmarks()
    .withFaceDescriptors();
    
  if (!result || result.length === 0) {
    throw new Error("Wajah tidak terdeteksi. Gunakan foto yang lebih jelas.");
  }
  
  if (result.length > 1) {
    throw new Error("Foto hanya boleh berisi satu wajah.");
  }
  
  if (!result[0] || !result[0].descriptor) {
    throw new Error("Descriptor wajah gagal dibuat. Coba gunakan foto lain.");
  }
  
  return Array.from(result[0].descriptor);
}

/**
 * Captures currently displayed frame from HTMLVideoElement and converts to File.
 */
export function captureImageFromVideo(videoElement: HTMLVideoElement): Promise<File> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = videoElement.videoWidth || 640;
      canvas.height = videoElement.videoHeight || 480;
      
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
      }
      
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `captured_${Date.now()}.jpg`, { type: "image/jpeg" });
          resolve(file);
        } else {
          reject(new Error("Gagal mengambil gambar dari video."));
        }
      }, "image/jpeg", 0.95);
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Validates face descriptor array matching 128 numbers requirement.
 */
export function validateFaceDescriptor(descriptor: any): boolean {
  if (!descriptor) return false;
  if (Array.isArray(descriptor)) {
    return descriptor.length === 128 && descriptor.every(num => typeof num === "number");
  }
  if (descriptor instanceof Float32Array) {
    return descriptor.length === 128;
  }
  return false;
}

/**
 * Compares two descriptors using Euclidean Distance.
 */
export function compareFaceDescriptors(
  descriptor1: number[],
  descriptor2: number[],
  threshold = 0.6
): { verified: boolean; distance: number } {
  try {
    const faceapi = (window as any).faceapi;
    if (!faceapi) {
      throw new Error("face-api tidak tersedia");
    }
    const distance = faceapi.euclideanDistance(new Float32Array(descriptor1), new Float32Array(descriptor2));
    return {
      verified: distance < threshold,
      distance
    };
  } catch (err) {
    console.error("Kesalahan perbandingan wajah:", err);
    return { verified: false, distance: 1.0 };
  }
}
