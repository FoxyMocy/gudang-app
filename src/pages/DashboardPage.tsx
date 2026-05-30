import { useEffect, useState } from "react";
import { useAuth, authFetch } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package, ArrowDownToLine, ArrowUpFromLine, AlertTriangle } from "lucide-react";

interface DashboardData {
  total_barang: number;
  stok_masuk_hari_ini: number;
  stok_keluar_hari_ini: number;
  barang_stok_rendah: { barang_id: number; nama_barang: string; sku: string; stok: number }[];
  transaksi_terbaru: { tipe: string; nama_barang: string; jumlah: number; tanggal: string; created_at: string }[];
}

export function DashboardPage() {
  const { token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (!token) return;
    authFetch("/api/dashboard", token).then((r) => r.json()).then(setData);
  }, [token]);

  if (!data) return <div className="text-muted-foreground">Memuat data...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Barang</CardTitle>
            <Package size={18} className="text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.total_barang}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stok Masuk Hari Ini</CardTitle>
            <ArrowDownToLine size={18} className="text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">+{data.stok_masuk_hari_ini}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stok Keluar Hari Ini</CardTitle>
            <ArrowUpFromLine size={18} className="text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">-{data.stok_keluar_hari_ini}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stok Rendah</CardTitle>
            <AlertTriangle size={18} className="text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{(data.barang_stok_rendah ?? []).length}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Barang Stok Rendah */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Barang Stok Rendah (≤10)</CardTitle>
          </CardHeader>
          <CardContent>
            {(data.barang_stok_rendah ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Semua stok aman</p>
            ) : (
              <div className="space-y-2">
                {(data.barang_stok_rendah ?? []).map((b) => (
                  <div key={b.barang_id} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                    <div>
                      <div className="font-medium text-sm">{b.nama_barang}</div>
                      <div className="text-xs text-muted-foreground">{b.sku}</div>
                    </div>
                    <Badge variant={b.stok === 0 ? "destructive" : "secondary"}>
                      {b.stok} unit
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Transaksi Terbaru */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Transaksi Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {(data.transaksi_terbaru ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada transaksi</p>
            ) : (
              <div className="space-y-2">
                {(data.transaksi_terbaru ?? []).map((t, i) => (
                  <div key={i} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                    <div>
                      <div className="font-medium text-sm">{t.nama_barang}</div>
                      <div className="text-xs text-muted-foreground">{t.tanggal}</div>
                    </div>
                    <Badge variant={t.tipe === "masuk" ? "default" : "destructive"}>
                      {t.tipe === "masuk" ? "+" : "-"}{t.jumlah}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
