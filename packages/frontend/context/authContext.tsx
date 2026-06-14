"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { UserProfile, AuthContextType } from "../types";
import { api, getToken } from "../services/api";
import { useRouter, usePathname } from "next/navigation";

const AuthContext = createContext<AuthContextType & {
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  isLoggingIn: boolean;
  loginError: string | null;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
} | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    async function loadUser() {
      const token = getToken();
      if (token) {
        try {
          const profile = await api.getMe();
          setUser(profile);
        } catch (e: any) {
          console.error("Failed to load user profile on mount:", e);
          api.logout();
          setUser(null);
        }
      }
      setLoading(false);
    }
    loadUser();
  }, []);

  // Simple client-side route shielding
  useEffect(() => {
    if (!loading) {
      if (!user) {
        if (pathname !== "/login") {
          router.replace("/login");
        }
      } else {
        if (user.role === "admin") {
          if (!pathname.startsWith("/admin")) {
            router.replace("/admin/dashboard");
          }
        } else if (user.role === "guru") {
          if (!pathname.startsWith("/guru")) {
            router.replace("/guru/home");
          }
        }
      }
    }
  }, [user, loading, pathname, router]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const { user: profile } = await api.login(email, password);
      setUser(profile);
      setIsLoggingIn(false);
      
      if (profile.role === "admin") {
        router.replace("/admin/dashboard");
      } else {
        router.replace("/guru/home");
      }
      return profile;
    } catch (e: any) {
      setIsLoggingIn(false);
      const errMsg = e.message || "Gagal masuk.";
      setLoginError(errMsg);
      throw e;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await api.logout();
      setUser(null);
      router.replace("/login");
    } catch (e: any) {
      console.error("Failed to logout:", e);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      error, 
      isDemoMode: false,
      login, 
      logout, 
      isLoggingIn, 
      loginError,
      setUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
