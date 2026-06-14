"use client";

import React, { useState } from "react";
import { SchoolLogo } from "../../components/SchoolLogo";
import { useAuth } from "../../context/authContext";
import { Mail, Lock, Eye, EyeOff, Info, AlertTriangle, Sparkles } from "lucide-react";

export default function LoginPage() {
  const { login, isLoggingIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Mohon isi semua kolom email dan kata sandi.");
      return;
    }
    setErrorMsg(null);
    try {
      await login(email, password);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal masuk. Periksa kembali email dan password.");
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 flex flex-col items-center justify-center bg-background-cream text-text-dark font-sans relative overflow-hidden" id="login-container">
      {/* Decorative Subtle Islamic Geometric Star Background */}
      <div className="absolute top-0 right-0 w-80 h-80 opacity-5 pointer-events-none text-primary-navy">
        <svg viewBox="0 0 100 100" fill="currentColor">
          <polygon points="50,0 65,35 100,50 65,65 50,100 35,65 0,50 35,35" />
          <polygon points="50,0 65,35 100,50 65,65 50,100 35,65 0,50 35,35" transform="rotate(45 50 50)" />
        </svg>
      </div>
      <div className="absolute -bottom-10 -left-10 w-96 h-96 opacity-5 pointer-events-none text-primary-navy">
        <svg viewBox="0 0 100 100" fill="currentColor">
          <polygon points="50,0 65,35 100,50 65,65 50,100 35,65 0,50 35,35" />
          <polygon points="50,0 65,35 100,50 65,65 50,100 35,65 0,50 35,35" transform="rotate(45 50 50)" />
        </svg>
      </div>

      {/* Header Branding */}
      <div className="flex flex-col items-center mb-6 text-center z-10" id="login_branding_header">
        <div className="w-36 h-36 bg-white rounded-full flex items-center justify-center p-2.5 shadow-level2 mb-4 transform hover:scale-105 transition-transform duration-300" id="login_logo_circle">
          <img
            src="/logo-sekolah.jpg"
            alt="Sekolah Alam Al-Karim"
            className="w-full h-full object-cover rounded-full"
            id="login_logo_img"
          />
        </div>
        
        <h1 className="text-3xl font-bold text-primary-navy tracking-tight" id="login_app_title">
          AbsenGuru
        </h1>
        <p className="text-xs font-bold text-gold-accent tracking-widest mt-1 uppercase" id="login_app_subtitle">
          SISTEM ABSENSI GURU
        </p>
        <span className="text-xs text-slate-500 font-medium font-sans mt-0.5">
          Sekolah Alam Al-Karim
        </span>
      </div>

      {/* Main Login Form Card */}
      <div 
        className="w-full max-w-md bg-white rounded-2xl p-6 shadow-level2 border-t-4 border-gold-accent z-10 transition-all duration-300"
        id="login_form_card"
      >
        <form onSubmit={handleSubmit} className="space-y-5" id="login_form">
          {errorMsg && (
            <div className="flex items-start bg-red-50 border-l-4 border-red-danger p-3 rounded-lg text-xs text-red-700 font-sans gap-2" id="login_error_box">
              <AlertTriangle className="w-4 h-4 text-red-danger flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Email input field */}
          <div className="space-y-1.5" id="login_email_group">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider" htmlFor="email-input">
              Email Institusi
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                <Mail className="w-5 h-5" />
              </span>
              <input
                id="email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@alkarim.sch.id"
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy focus:border-transparent text-sm transition-all placeholder:text-slate-400 font-sans text-slate-800"
              />
            </div>
          </div>

          {/* Password input field */}
          <div className="space-y-1.5" id="login_password_group">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider" htmlFor="password-input">
              Kata Sandi
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
                <Lock className="w-5 h-5" />
              </span>
              <input
                id="password-input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                required
                className="w-full pl-10 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-navy focus:border-transparent text-sm transition-all placeholder:text-slate-400 font-sans text-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                id="toggle-password-visibility"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full py-3.5 px-4 bg-primary-navy hover:bg-opacity-95 text-white font-semibold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-wait uppercase tracking-wider mt-2"
            id="login-button"
          >
            {isLoggingIn ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>MEMVERIFIKASI...</span>
              </>
            ) : (
              <>
                <span>Masuk</span>
                <span className="text-gold-accent font-bold">➔</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Info notice block */}
      <div 
        className="w-full max-w-md mt-6 flex items-start gap-2.5 bg-slate-100 p-4 rounded-xl text-xs text-slate-600 font-sans leading-relaxed"
        id="login_helper_box"
      >
        <Info className="w-5 h-5 text-primary-navy flex-shrink-0 mt-0.5" />
        <p>
          Gunakan akun yang diberikan oleh admin sekolah untuk mengakses sistem absensi. Hubungi admin tata usaha jika terjadi kendala login.
        </p>
      </div>

      {/* Demo Credentials Drawer helper for easy evaluation in standard workspace */}
      <div 
        className="w-full max-w-md mt-4 p-3 border border-dashed border-gold-accent/40 bg-gold-accent/5 rounded-xl text-[10px] text-slate-600 font-mono space-y-1"
        id="demo_note_box"
      >
        <div className="flex items-center gap-1.5 font-sans font-semibold text-primary-navy mb-1 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-gold-accent" />
          <span>Kredensial Akun Percobaan (Demo Mode):</span>
        </div>
        <div><strong>Admin:</strong> syeinalifaa@gmail.com (sandi: admin123)</div>
        <div><strong>Guru:</strong> sarah.alquran@school.id (sandi: guru123)</div>
        <div><strong>Guru:</strong> ahmad.fathoni@school.id (sandi: guru123)</div>
      </div>

      <footer className="mt-12 text-slate-400 text-[10px] font-semibold text-center uppercase tracking-widest z-10">
        © 2024 - 2026 SEKOLAH ALAM AL-KARIM
      </footer>
    </div>
  );
}
