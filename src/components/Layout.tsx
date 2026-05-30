import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  LayoutDashboard,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  Users,
  LogOut,
  Warehouse,
  UserCircle,
  Menu,
  Tag,
} from "lucide-react";

export type Page = "dashboard" | "kategori" | "barang" | "stok-masuk" | "stok-keluar" | "users" | "profile";

interface LayoutProps {
  children: React.ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

const navItems: { page: Page; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
  { page: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
  { page: "kategori", label: "Master Kategori", icon: <Tag size={18} /> },
  { page: "barang", label: "Master Barang", icon: <Package size={18} /> },
  { page: "stok-masuk", label: "Stok Masuk", icon: <ArrowDownToLine size={18} /> },
  { page: "stok-keluar", label: "Stok Keluar", icon: <ArrowUpFromLine size={18} /> },
  { page: "users", label: "Kelola User", icon: <Users size={18} />, adminOnly: true },
];

const pageTitles: Record<Page, string> = {
  dashboard: "Dashboard",
  kategori: "Master Kategori",
  barang: "Master Barang",
  "stok-masuk": "Stok Masuk",
  "stok-keluar": "Stok Keluar",
  users: "Kelola User",
  profile: "Profil Saya",
};

function SidebarNav({ currentPage, onNavigate, onNavigateMobile }: {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onNavigateMobile?: () => void;
}) {
  const { user, logout } = useAuth();

  function handleNav(page: Page) {
    onNavigate(page);
    onNavigateMobile?.();
  }

  function handleLogout() {
    logout();
    onNavigateMobile?.();
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 flex items-center gap-2">
        <Warehouse size={24} className="text-indigo-600" />
        <span className="font-bold text-lg">Gudang App</span>
      </div>
      <Separator />
      <nav className="flex-1 p-2 space-y-1">
        {navItems.map((item) => {
          if (item.adminOnly && user?.role !== "admin") return null;
          return (
            <Button
              key={item.page}
              variant={currentPage === item.page ? "secondary" : "ghost"}
              className="w-full justify-start gap-2"
              onClick={() => handleNav(item.page)}
            >
              {item.icon}
              {item.label}
            </Button>
          );
        })}
      </nav>
      <Separator />
      <div className="p-4 space-y-2">
        <div className="text-sm mb-2">
          <div className="font-medium">{user?.full_name}</div>
          <div className="text-muted-foreground capitalize">{user?.role?.replace("_", " ")}</div>
        </div>
        <Button
          variant={currentPage === "profile" ? "secondary" : "outline"}
          size="sm"
          className="w-full gap-2"
          onClick={() => handleNav("profile")}
        >
          <UserCircle size={14} />
          Profil Saya
        </Button>
        <Button variant="outline" size="sm" className="w-full gap-2" onClick={handleLogout}>
          <LogOut size={14} />
          Keluar
        </Button>
      </div>
    </div>
  );
}

export function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Desktop sidebar — hidden below lg */}
      <aside className="hidden lg:flex w-64 bg-white/80 backdrop-blur-sm border-r flex-col shrink-0">
        <SidebarNav currentPage={currentPage} onNavigate={onNavigate} />
      </aside>

      {/* Mobile sidebar via Sheet */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-64 p-0 bg-white/80 backdrop-blur-sm">
          <SheetTitle className="sr-only">Navigasi</SheetTitle>
          <SidebarNav
            currentPage={currentPage}
            onNavigate={onNavigate}
            onNavigateMobile={() => setSidebarOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <main className="flex-1 overflow-auto min-w-0">
        {/* Mobile top bar — visible below lg */}
        <div className="lg:hidden sticky top-0 z-10 flex items-center gap-3 bg-white/80 backdrop-blur-sm border-b px-4 py-3">
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </Button>
          <div className="flex items-center gap-2">
            <Warehouse size={20} className="text-indigo-600" />
            <span className="font-semibold">{pageTitles[currentPage]}</span>
          </div>
        </div>

        <div className="p-4 md:p-6 w-full">
          {children}
        </div>
      </main>
    </div>
  );
}
