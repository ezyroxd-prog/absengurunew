import React, { createContext, useContext, useState, useEffect } from "react";
import { UserProfile, AuthContextType } from "../types";
import { subscribeToAuth, loginWithEmail, logout as serviceLogout } from "../services/authService";
import { isConfigured } from "../services/firebase";

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Listen to authentication changes
    const unsubscribe = subscribeToAuth((profile) => {
      setUser(profile);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, error, isDemoMode: !isConfigured }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const profile = await loginWithEmail(email, password);
      setIsLoggingIn(false);
      return profile;
    } catch (e: any) {
      setIsLoggingIn(false);
      setLoginError(e.message || "Gagal masuk.");
      throw e;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await serviceLogout();
    } catch (e: any) {
      console.error("Gagal keluar:", e);
    }
  };

  return {
    ...context,
    isLoggingIn,
    loginError,
    login,
    logout
  };
};
