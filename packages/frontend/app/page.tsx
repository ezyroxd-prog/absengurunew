"use client";

import { useAuth } from "../context/authContext";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { loading } = useAuth();

  return (
    <div className="min-h-screen bg-background-cream flex flex-col items-center justify-center p-6 text-center text-primary-navy font-sans">
      <Loader2 className="w-10 h-10 animate-spin text-primary-navy mb-4" />
      <h4 className="text-sm font-bold uppercase tracking-wider">Memulai AbsenGuru...</h4>
      <p className="text-xs text-slate-400 mt-1">Menyelaraskan database Sekolah Alam Al-Karim</p>
    </div>
  );
}
