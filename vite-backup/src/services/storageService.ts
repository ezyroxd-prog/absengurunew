import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage, isConfigured } from "./firebase";

/**
 * Uploads a teacher face photo to Firebase Storage path: teacher_faces/{uid}/profile.jpg
 * Returns the download URL string.
 */
export async function uploadTeacherFacePhoto(uid: string, file: File): Promise<string> {
  if (!isConfigured || !storage) {
    throw new Error("Firebase Storage belum dikonfigurasi.");
  }

  try {
    const fileRef = ref(storage, `teacher_faces/${uid}/profile.jpg`);
    
    // Upload bytes
    await uploadBytes(fileRef, file);
    
    // Get downlaod URL
    const downloadURL = await getDownloadURL(fileRef);
    return downloadURL;
  } catch (error) {
    console.error("Gagal mengunggah foto wajah ke Firebase Storage:", error);
    throw new Error("Gagal mengunggah foto wajah.");
  }
}
