import { useEffect, useState } from "react";
import { useAuth, authFetch } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";

interface Transaksi {
  keluar_id: number;
  barang_id: number;
  nama_barang: string;
  sku: string;
  jumlah: number;
  harga_jual_saat_transaksi: number;
  tujuan: string;
  alasan: string;
  tanggal: string;
  keterangan: string | null;
  created_at: string;
}

interface BarangOption {
  barang_id: number;
  nama_barang: string;
}

const ALASAN_OPTIONS = [
  { value: "dijual", label: "Dijual" },
  { value: "transfer", label: "Transfer" },
  { value: "disposal", label: "Disposal" },
  { value: "retur", label: "Retur" },
];

export function StokKeluarPage() {
  const { token, user } = useAuth();
  const [transaksi, setTransaksi] = useState<Transaksi[]>([]);
  const [barangList, setBarangList] = useState<BarangOption[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState({
    barang_id: "",
    jumlah: "",
    harga_jual_saat_transaksi: "",
    tujuan: "",
    alasan: "",
    tanggal: new Date().toISOString().split("T")[0],
    keterangan: "",
  });

  const isAdmin = user?.role === "admin";

  async function loadData() {
    const [txRes, brgRes] = await Promise.all([
      authFetch("/api/stok-keluar", token!),
      authFetch("/api/barang", token!),
    ]);
    const txData = await txRes.json();
    setTransaksi(Array.isArray(txData) ? txData : []);
    const allBarang = await brgRes.json();
    setBarangList(Array.isArray(allBarang) ? allBarang.map((b: any) => ({ barang_id: b.barang_id, nama_barang: b.nama_barang })) : []);
  }

  useEffect(() => { if (token) loadData(); }, [token]);

  function openCreate() {
    setForm({
      barang_id: "",
      jumlah: "",
      harga_jual_saat_transaksi: "",
      tujuan: "",
      alasan: "",
      tanggal: new Date().toISOString().split("T")[0],
      keterangan: "",
    });
    setError("");
    setDialogOpen(true);
  }

  async function handleSave() {
    setError("");
    setLoading(true);
    try {
      const body = {
        barang_id: Number(form.barang_id),
        jumlah: Number(form.jumlah),
        harga_jual_saat_transaksi: Number(form.harga_jual_saat_transaksi),
        tujuan: form.tujuan,
        alasan: form.alasan,
        tanggal: form.tanggal,
        keterangan: form.keterangan || null,
      };
      const res = await authFetch("/api/stok-keluar", token!, { method: "POST", body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDialogOpen(false);
      loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    const res = await authFetch(`/api/stok-keluar/${deleteId}`, token!, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) { alert(data.error); return; }
    setDeleteId(null);
    loadData();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Stok Keluar</h1>
        <Button onClick={openCreate} className="gap-2 w-full sm:w-auto">
          <Plus size={16} /> Input Baru
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>Barang</TableHead>
                <TableHead>Tujuan</TableHead>
                <TableHead>Alasan</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
                <TableHead className="text-right">Harga Jual</TableHead>
                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {transaksi.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Belum ada transaksi stok keluar
                  </TableCell>
                </TableRow>
              ) : (
                transaksi.map((t) => (
                  <TableRow key={t.keluar_id}>
                    <TableCell>{t.tanggal}</TableCell>
                    <TableCell>
                      <div className="font-medium">{t.nama_barang}</div>
                      <div className="text-xs text-muted-foreground font-mono">{t.sku}</div>
                    </TableCell>
                    <TableCell>{t.tujuan}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{t.alasan}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium text-red-600">-{t.jumlah}</TableCell>
                    <TableCell className="text-right">Rp {t.harga_jual_saat_transaksi.toLocaleString("id-ID")}</TableCell>
                    {isAdmin && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setDeleteId(t.keluar_id)}>
                          <Trash2 size={14} />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Input Stok Keluar</DialogTitle>
          </DialogHeader>
          {error && <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">{error}</div>}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Barang</Label>
              <Select value={form.barang_id} onValueChange={(v) => setForm({ ...form, barang_id: v })}>
                <SelectTrigger><SelectValue placeholder="Pilih barang" /></SelectTrigger>
                <SelectContent>
                  {barangList.map((b) => (
                    <SelectItem key={b.barang_id} value={String(b.barang_id)}>{b.nama_barang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Jumlah</Label>
                <Input type="number" value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Harga Jual (saat transaksi)</Label>
                <Input type="number" value={form.harga_jual_saat_transaksi} onChange={(e) => setForm({ ...form, harga_jual_saat_transaksi: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Tujuan</Label>
              <Input value={form.tujuan} onChange={(e) => setForm({ ...form, tujuan: e.target.value })} placeholder="Nama customer / departemen" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Alasan</Label>
                <Select value={form.alasan} onValueChange={(v) => setForm({ ...form, alasan: v })}>
                  <SelectTrigger><SelectValue placeholder="Pilih alasan" /></SelectTrigger>
                  <SelectContent>
                    {ALASAN_OPTIONS.map((a) => (
                      <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tanggal</Label>
                <Input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Keterangan (opsional)</Label>
              <Input value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={loading}>{loading ? "Menyimpan..." : "Simpan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Transaksi</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Yakin ingin menghapus transaksi stok keluar ini?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Batal</Button>
            <Button variant="destructive" onClick={handleDelete}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
