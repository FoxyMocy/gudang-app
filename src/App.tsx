import { useState } from "react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { KategoriPage } from "@/pages/KategoriPage";
import { BarangPage } from "@/pages/BarangPage";
import { StokMasukPage } from "@/pages/StokMasukPage";
import { StokKeluarPage } from "@/pages/StokKeluarPage";
import { UserManagementPage } from "@/pages/UserManagementPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { Layout, type Page } from "@/components/Layout";
import "./index.css";

function AppContent() {
  const { user, isLoading } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground">Memuat...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const pages: Record<Page, React.ReactNode> = {
    dashboard: <DashboardPage />,
    kategori: <KategoriPage />,
    barang: <BarangPage />,
    "stok-masuk": <StokMasukPage />,
    "stok-keluar": <StokKeluarPage />,
    users: <UserManagementPage />,
    profile: <ProfilePage />,
  };

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
      {pages[currentPage]}
    </Layout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
