import React, { useEffect } from "react";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { useRouter } from "./hooks/useRouter";
import { Login } from "./pages/Login";
import { GuruHome } from "./pages/GuruHome";
import { GuruRiwayat } from "./pages/GuruRiwayat";
import { GuruSkor } from "./pages/GuruSkor";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminRekap } from "./pages/AdminRekap";
import { AdminKelolaGuru } from "./pages/AdminKelolaGuru";
import { Loader2 } from "lucide-react";

// Inner shell of the app that accesses context
const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const { path, navigate } = useRouter();

  useEffect(() => {
    // If auth state loaded and no hash path exists, redirect to login
    if (!loading && !user && path !== "/login") {
      navigate("/login");
    }
  }, [user, loading, path]);

  // Route shielding & redirect adjustments
  useEffect(() => {
    if (!loading && user) {
      if (user.role === "admin") {
        // Redirection for Admin
        if (!path.startsWith("/admin")) {
          navigate("/admin/dashboard");
        }
      } else if (user.role === "guru") {
        // Redirection for Teacher (Guru)
        if (!path.startsWith("/guru")) {
          navigate("/guru/home");
        }
      }
    }
  }, [user, loading, path]);

  // Show a beautiful, centered spinner when checking user profiles on first load
  if (loading) {
    return (
      <div className="min-h-screen bg-background-cream flex flex-col items-center justify-center p-6 text-center text-primary-navy font-sans">
        <Loader2 className="w-10 h-10 animate-spin text-primary-navy mb-4" />
        <h4 className="text-sm font-bold uppercase tracking-wider">Memulai AbsenGuru...</h4>
        <p className="text-xs text-slate-400 mt-1">Menyelaraskan database Sekolah Alam Al-Karim</p>
      </div>
    );
  }

  // Active Routing Table Map
  const renderRoute = () => {
    switch (path) {
      case "/login":
        return <Login onLoginSuccess={(role) => navigate(role === "admin" ? "/admin/dashboard" : "/guru/home")} />;
      case "/guru/home":
        return <GuruHome />;
      case "/guru/riwayat":
        return <GuruRiwayat />;
      case "/guru/skor":
        return <GuruSkor />;
      case "/admin/dashboard":
        return <AdminDashboard />;
      case "/admin/rekap":
        return <AdminRekap />;
      case "/admin/guru":
        return <AdminKelolaGuru />;
      default:
        // Default fallbacks with security guards
        if (!user) {
          return <Login onLoginSuccess={(role) => navigate(role === "admin" ? "/admin/dashboard" : "/guru/home")} />;
        } else {
          return user.role === "admin" ? <AdminDashboard /> : <GuruHome />;
        }
    }
  };

  return (
    <div className="bg-background-cream min-h-screen select-text" id="app_routing_canvas">
      {renderRoute()}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
