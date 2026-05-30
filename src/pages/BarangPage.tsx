import { useEffect, useState } from "react";
import { useAuth, authFetch } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2, Search } from "lucide-react";

interface Barang {
  barang_id: number;
  nama_barang: string;
  sku: string;
  kategori: string;
  harga_beli: number;
  harga_jual: number;
  deskripsi: string | null;
  stok: number;
}

interface KategoriOption {
  nama_kategori: string;
}

const emptyForm = { nama_barang: "", sku: "", kategori: "", harga_beli: "", harga_jual: "", deskripsi: "" };

export function BarangPage() {
  const { token, user } = useAuth();
  const [barang, setBarang] = useState<Barang[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriOption[]>([]);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const isAdmin = user?.role === "admin";

  async function loadBarang() {
    const url = search ? `/api/barang?search=${encodeURIComponent(search)}` : "/api/barang";
    const res = await authFetch(url, token!);
    const data = await res.json();
    setBarang(Array.isArray(data) ? data : []);
  }

  async function loadKategori() {
    const res = await authFetch("/api/kategori", token!);
    const data = await res.json();
    setKategoriList(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    if (token) {
      loadBarang();
      loadKategori();
    }
  }, [token, search]);

  function openCreate() {
    setEditId(null);
    setForm(emptyForm);
    setError("");
    setDialogOpen(true);
  }

  function openEdit(b: Barang) {
    setEditId(b.barang_id);
    setForm({
      nama_barang: b.nama_barang,
      sku: b.sku,
      kategori: b.kategori,
      harga_beli: String(b.harga_beli),
      harga_jual: String(b.harga_jual),
      deskripsi: b.deskripsi ?? "",
    });
    setError("");
    setDialogOpen(true);
  }

  async function handleSave() {
    setError("");
    setLoading(true);
    try {
      const body = {
        nama_barang: form.nama_barang,
        sku: form.sku,
        kategori: form.kategori,
        harga_beli: Number(form.harga_beli),
        harga_jual: Number(form.harga_jual),
        deskripsi: form.deskripsi || null,
      };
      const url = editId ? `/api/barang/${editId}` : "/api/barang";
      const method = editId ? "PUT" : "POST";
      const res = await authFetch(url, token!, { method, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDialogOpen(false);
      loadBarang();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    const res = await authFetch(`/api/barang/${deleteId}`, token!, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) { alert(data.error); return; }
    setDeleteId(null);
    loadBarang();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Master Data Barang</h1>
        {isAdmin && (
          <Button onClick={openCreate} className="gap-2 w-full sm:w-auto">
            <Plus size={16} /> Tambah Barang
          </Button>
        )}
      </div>

      <div className="relative w-full sm:max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cari nama atau SKU..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead className="text-right">Harga Beli</TableHead>
                <TableHead className="text-right">Harga Jual</TableHead>
                <TableHead className="text-right">Stok</TableHead>
                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {barang.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Tidak ada data barang
                  </TableCell>
                </TableRow>
              ) : (
                barang.map((b) => (
                  <TableRow key={b.barang_id}>
                    <TableCell className="font-medium">{b.nama_barang}</TableCell>
                    <TableCell className="font-mono text-sm">{b.sku}</TableCell>
                    <TableCell>{b.kategori}</TableCell>
                    <TableCell className="text-right">Rp {b.harga_beli.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right">Rp {b.harga_jual.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={b.stok <= 10 ? "destructive" : "default"}>
                        {b.stok}
                      </Badge>
                    </TableCell>
                    {isAdmin && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(b)}>
                          <Pencil size={14} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteId(b.barang_id)}>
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

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Barang" : "Tambah Barang Baru"}</DialogTitle>
          </DialogHeader>
          {error && <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">{error}</div>}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nama Barang</Label>
              <Input value={form.nama_barang} onChange={(e) => setForm({ ...form, nama_barang: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>SKU</Label>
                <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Kategori</Label>
                <Select value={form.kategori} onValueChange={(v) => setForm({ ...form, kategori: v })}>
                  <SelectTrigger><SelectValue placeholder="Pilih kategori" /></SelectTrigger>
                  <SelectContent>
                    {kategoriList.length === 0 ? (
                      <SelectItem value="__none" disabled>Belum ada kategori. Buat dulu di Master Kategori.</SelectItem>
                    ) : (
                      kategoriList.map((k) => (
                        <SelectItem key={k.nama_kategori} value={k.nama_kategori}>{k.nama_kategori}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Harga Beli</Label>
                <Input type="number" value={form.harga_beli} onChange={(e) => setForm({ ...form, harga_beli: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Harga Jual</Label>
                <Input type="number" value={form.harga_jual} onChange={(e) => setForm({ ...form, harga_jual: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Deskripsi (opsional)</Label>
              <Input value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} />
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
            <DialogTitle>Hapus Barang</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Yakin ingin menghapus barang ini? Tindakan tidak bisa dibatalkan.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Batal</Button>
            <Button variant="destructive" onClick={handleDelete}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
