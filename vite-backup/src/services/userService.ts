import { UserProfile } from "../types";
import { saveUserProfile, getUserProfile } from "./dataService";
import { isConfigured, db, auth } from "./firebase";
import { doc, updateDoc } from "firebase/firestore";
import { sendPasswordResetEmail, createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { initializeApp, deleteApp } from "firebase/app";
import firebaseConfig from "./firebase-applet-config.json";

/**
 * Validates the face descriptor to ensure it is correct and has exactly 128 dimensions.
 */
function validateFaceDescriptor(faceDescriptor: number[] | null | undefined): void {
  if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
    throw new Error("Descriptor wajah belum berhasil dibuat. Silakan verifikasi foto wajah terlebih dahulu.");
  }
}

/**
 * Creates a new teacher user with active status, face descriptor, and profile url.
 * Registers the user in Firebase Auth using a secondary configuration if Firebase is active.
 */
export async function createTeacherUser(
  fullName: string,
  email: string,
  phone: string,
  faceDescriptor: number[],
  photoUrl: string,
  uid?: string,
  password?: string,
  division?: "tk" | "sd" | "smp" | "sma"
): Promise<UserProfile> {
  // Validate face-descriptor
  validateFaceDescriptor(faceDescriptor);

  const cleanEmail = email.toLowerCase().trim();
  let finalUid = uid;

  if (isConfigured && !finalUid && password) {
    try {
      // Create user in Firebase Auth using a secondary temporary App instance
      const secondaryAppName = `TeacherCreation_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);
      
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
      finalUid = userCredential.user.uid;
      
      // Clean up secondary auth session and app
      await signOut(secondaryAuth);
      await deleteApp(secondaryApp);
    } catch (e: any) {
      console.error("Firebase auth creation failed inside admin page:", e);
      let errorMsg = e.message || "Gagal membuat akun autentikasi guru.";
      if (e.code === "auth/email-already-in-use") {
        errorMsg = "Email ini sudah terdaftar di sistem Autentikasi Firebase.";
      } else if (e.code === "auth/weak-password") {
        errorMsg = "Password terlalu lemah. Masukkan minimal 6 karakter.";
      } else if (e.code === "auth/invalid-email") {
        errorMsg = "Format email tidak valid.";
      }
      throw new Error(errorMsg);
    }
  }

  if (!finalUid) {
    finalUid = isConfigured 
       ? `guru_fb_${Math.random().toString(36).substring(2, 9)}`
       : `guru_${Date.now()}`;
  }

  const div = division || "sd";
  const labelMap = { tk: "TK", sd: "SD", smp: "SMP", sma: "SMA" };
  const locMap = {
    tk: "TK Sekolah Alam Al-Karim",
    sd: "SD Sekolah Alam Al-Karim",
    smp: "SMP Sekolah Alam Al-Karim",
    sma: "SMA Sekolah Alam Al-Karim"
  };

  const profile: UserProfile = {
    uid: finalUid,
    full_name: fullName,
    email: cleanEmail,
    role: "guru",
    phone,
    is_active: true,
    face_descriptor: faceDescriptor,
    photo_url: photoUrl,
    division: div,
    division_label: labelMap[div],
    division_location_name: locMap[div],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (!isConfigured && password) {
    profile.password = password;
  }

  // Save via dataService (handles Firestore vs localStorage)
  await saveUserProfile(profile);

  if (isConfigured) {
    // If we didn't register them directly (or as automatic fallback), still keep reset email capability
    if (!password) {
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
      } catch (e) {
        console.warn("Could not send password reset invitation instantly in client sandbox:", e);
      }
    }
  } else {
    // Sync into localStorage auth simulation if not configured
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const exists = users.some(u => u.uid === finalUid);
    if (!exists) {
      users.push(profile);
    } else {
      const idx = users.findIndex(u => u.uid === finalUid);
      if (idx > -1) {
        users[idx] = { ...users[idx], ...profile };
      }
    }
    localStorage.setItem("absen_users", JSON.stringify(users));
  }

  return profile;
}

/**
 * Updates an existing teacher's face descriptor and profile photo url in Firestore or localStorage.
 */
export async function updateTeacherFaceData(
  uid: string,
  faceDescriptor: number[],
  photoUrl: string
): Promise<void> {
  // Validate face-descriptor
  validateFaceDescriptor(faceDescriptor);

  if (isConfigured) {
    const p = `users/${uid}`;
    try {
      await updateDoc(doc(db, "users", uid), {
        face_descriptor: faceDescriptor,
        photo_url: photoUrl,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      // Direct handle with custom Firebase skill error wrapper
      const errInfo = {
        error: e instanceof Error ? e.message : String(e),
        operationType: "update",
        path: p,
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email
        }
      };
      console.error("Firestore Error: ", JSON.stringify(errInfo));
      throw new Error("Gagal menyimpan data guru.");
    }
  } else {
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const idx = users.findIndex(u => u.uid === uid);
    if (idx > -1) {
      users[idx] = {
        ...users[idx],
        face_descriptor: faceDescriptor,
        photo_url: photoUrl,
        updated_at: new Date().toISOString()
      };
      localStorage.setItem("absen_users", JSON.stringify(users));
    } else {
      throw new Error("Data guru tidak ditemukan di sistem simulasi.");
    }
  }
}
