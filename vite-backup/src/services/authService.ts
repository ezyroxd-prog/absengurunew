import { 
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
} from "firebase/auth";
import { auth, isConfigured } from "./firebase";
import { getUserProfile, saveUserProfile } from "./dataService";
import { UserProfile } from "../types";

let currentDemoUser: UserProfile | null = null;
const demoListeners: Set<(u: UserProfile | null) => void> = new Set();

/**
 * Handle user email/password login.
 * Validates role-redirection and isActive status.
 */
export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.toLowerCase().trim();

  if (isConfigured) {
    try {
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const profile = await getUserProfile(credential.user.uid);
      if (!profile) {
        throw new Error("Profil pengguna tidak ditemukan di database.");
      }
      if (!profile.is_active) {
        await logout();
        throw new Error("Akun Anda sedang dinonaktifkan. Hubungi admin.");
      }
      return profile;
    } catch (error: any) {
      let message = error.message;
      if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
        message = "Email atau password salah.";
      } else if (error.code === "auth/invalid-email") {
        message = "Format email tidak valid.";
      }
      throw new Error(message);
    }
  } else {
    // Local storage lookup
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    const matched = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!matched) {
      throw new Error("Email tidak terdaftar.");
    }
    if (!matched.is_active) {
      throw new Error("Akun Anda sedang dinonaktifkan. Hubungi admin.");
    }
    // Verify password if one is set under the profile
    if (matched.password && matched.password !== password) {
      throw new Error("Password salah.");
    }
    // Simulate successful login
    currentDemoUser = matched;
    notifyListeners();
    return matched;
  }
}

/**
 * Handle user logout
 */
export async function logout(): Promise<void> {
  if (isConfigured) {
    await signOut(auth);
  } else {
    currentDemoUser = null;
    notifyListeners();
  }
}

/**
 * Subscribe to authentication adjustments/sessions.
 */
export function subscribeToAuth(callback: (user: UserProfile | null) => void): () => void {
  if (isConfigured) {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await getUserProfile(fbUser.uid);
          callback(profile);
        } catch {
          callback(null);
        }
      } else {
        callback(null);
      }
    });
  } else {
    demoListeners.add(callback);
    callback(currentDemoUser);
    return () => {
      demoListeners.delete(callback);
    };
  }
}

/**
 * For Admin only: Register a new teacher account.
 * Since an authenticated user cannot call createUserWithEmailAndPassword on the client without logging themselves out,
 * we handle this elegantly:
 * 1. If Firebase is active: We register the user in Firestore database, other teachers can use the password recovery / reset link to setup password on login.
 * 2. In local fallback: We register in localStorage.
 */
export async function adminCreateTeacherAccount(
  fullName: string,
  email: string,
  phone: string,
  faceDescriptor: number[],
  photoUrl: string
): Promise<UserProfile> {
  const cleanEmail = email.toLowerCase().trim();
  const uid = isConfigured 
    ? `guru_fb_${Math.random().toString(36).substring(2, 9)}` // generate a temporary UID, standard signup flow can attach password
    : `guru_${Date.now()}`;

  const profile: UserProfile = {
    uid,
    full_name: fullName,
    email: cleanEmail,
    role: "guru",
    phone,
    is_active: true,
    face_descriptor: faceDescriptor,
    photo_url: photoUrl,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Save the teacher profile in our datastore
  await saveUserProfile(profile);

  if (isConfigured) {
    // Send password reset/setup invitation after making Firestore placeholder
    try {
      // In a real staging scenario, admin can call an API or they setting invite links.
      // We also trigger raw reset email if active:
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (e) {
      console.warn("Could not fire password reset invitation email instantly inside client sandbox:", e);
    }
  } else {
    // Save in our LocalStorage Auth table
    const users: UserProfile[] = JSON.parse(localStorage.getItem("absen_users") || "[]");
    // Secure double registration check
    if (!users.some(u => u.email.toLowerCase() === cleanEmail)) {
      users.push(profile);
      localStorage.setItem("absen_users", JSON.stringify(users));
    }
  }

  return profile;
}

function notifyListeners() {
  demoListeners.forEach(listener => listener(currentDemoUser));
}
