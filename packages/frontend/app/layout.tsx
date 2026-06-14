import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "../context/authContext";

export const metadata: Metadata = {
  title: "AbsenGuru - Sekolah Alam Al-Karim",
  description: "Sistem Absensi Guru Berbasis Pengenalan Wajah dan Geofencing",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased">
      <head>
        {/* Load face-api.js CDN script before interactive */}
        <Script 
          src="https://cdn.jsdelivr.net/npm/@vladmandic/face-api/dist/face-api.js" 
          strategy="beforeInteractive" 
        />
      </head>
      <body className="min-h-full flex flex-col bg-background-cream text-text-dark font-sans select-text">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
