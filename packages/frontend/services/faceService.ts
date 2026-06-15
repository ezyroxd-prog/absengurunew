/**
 * Service for managing face detection and verification using face-api.js
 * loaded from a CDN as window.faceapi.
 */

export interface FaceDetails {
  descriptor: number[];
  detectionScore: number;
}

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

function getFaceApi(): any {
  const faceapi = (window as any).faceapi;
  if (!faceapi) {
    throw new Error("face-api.js belum dimuat dari CDN. Silakan periksa koneksi internet Anda.");
  }
  return faceapi;
}

let modelsLoaded = false;

/**
 * Loads required face-api.js models from JSDelivr CDN.
 */
export async function loadFaceApiModels(): Promise<void> {
  if (modelsLoaded) return;
  
  const faceapi = await waitForFaceApi();
  
  // We will try multiple CDNs sequentially in case one is down or blocked in the browser.
  const MODEL_URLS = [
    "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model",
    "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights",
    "https://cdn.jsdelivr.net/npm/face-api.js/weights"
  ];
  
  let lastError: any = null;
  for (const url of MODEL_URLS) {
    try {
      console.log(`Mencoba memuat model face-api dari: ${url}`);
      // Load SSD MobileNet v1, Landmarks, and Recognition models
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(url),
        faceapi.nets.faceLandmark68Net.loadFromUri(url),
        faceapi.nets.faceRecognitionNet.loadFromUri(url)
      ]);
      modelsLoaded = true;
      console.log(`Face-api models loaded successfully from ${url}`);
      return;
    } catch (error) {
      console.warn(`Gagal memuat model dari ${url}:`, error);
      lastError = error;
    }
  }
  
  throw new Error("Model pengenalan wajah gagal dimuat. Periksa koneksi internet.");
}

/**
 * Detects a single face in an HTML image or video element and returns its descriptor.
 */
export async function extractFaceDescriptor(
  element: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<FaceDetails> {
  try {
    const faceapi = await waitForFaceApi();
    await loadFaceApiModels();
    
    // Detect single face with landmarks and face descriptor
    const detection = await faceapi.detectSingleFace(element)
      .withFaceLandmarks()
      .withFaceDescriptor();
      
    if (!detection) {
      throw new Error("Wajah tidak terdeteksi. Posisikan wajah lurus di depan kamera.");
    }
    
    return {
      descriptor: Array.from(detection.descriptor), // convert Float32Array to standard array
      detectionScore: detection.detection.score
    };
  } catch (err: any) {
    console.error("Proses deteksi wajah gagal:", err);
    throw err;
  }
}

/**
 * Helper to extract descriptor from an uploaded File object by rendering it to an image.
 */
export function extractFaceDescriptorFromFile(file: File): Promise<FaceDetails> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = async () => {
        try {
          const result = await extractFaceDescriptor(img);
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => {
        reject(new Error("File gambar rusak atau tidak dapat dibaca."));
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => {
      reject(new Error("Gagal membaca file gambar."));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compares two descriptors using Euclidean Distance.
 * Returns true if verified (distance < 0.6), false otherwise.
 */
export function verifyFace(
  liveDescriptor: number[],
  storedDescriptor: number[],
  threshold = 0.6
): { verified: boolean; distance: number } {
  try {
    if (!storedDescriptor || storedDescriptor.length === 0) {
      console.warn("storedDescriptor kosong, verifikasi wajah gagal.");
      return { verified: false, distance: 1.0 };
    }
    
    const faceapi = (window as any).faceapi;
    if (!faceapi) {
      console.warn("face-api tidak tersedia di window, verifikasi wajah gagal.");
      return { verified: false, distance: 1.0 };
    }
    
    // Convert standard array back to Float32Array
    const desc1 = new Float32Array(liveDescriptor);
    const desc2 = new Float32Array(storedDescriptor);
    
    const distance = faceapi.euclideanDistance(desc1, desc2);
    const verified = distance < threshold;
    
    return {
      verified,
      distance
    };
  } catch (err) {
    console.error("Kesalahan perbandingan wajah:", err);
    return { verified: false, distance: 1.0 };
  }
}
