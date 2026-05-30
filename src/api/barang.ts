/**
 * barang.ts - API handler untuk Master Data Barang
 *
 * Routes:
 * - GET    /api/barang      → list barang + stok real-time (semua login)
 * - GET    /api/barang/:id  → detail barang + transaksi terakhir (semua login)
 * - POST   /api/barang      → tambah barang baru (admin)
 * - PUT    /api/barang/:id  → edit barang (admin)
 * - DELETE /api/barang/:id  → hapus barang (admin, cek tidak ada transaksi)
 */
import { db } from "../lib/db";
import { requireAuth, requireRole } from "../middleware/auth";
import type { Barang } from "../db/schema";

/** Helper: ambil ID dari URL path */
function getIdFromUrl(req: Request): number {
  const parts = new URL(req.url).pathname.split("/");
  return parseInt(parts[parts.length - 1] ?? "0");
}

/** Interface barang dengan stok real-time */
interface BarangDenganStok extends Barang {
  stok: number;
}

/**
 * GET /api/barang
 * Query params: ?search=xxx (filter by nama_barang atau SKU)
 * Response: array barang dengan stok real-time
 */
export async function handleListBarang(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const url = new URL(req.url);
  const search = url.searchParams.get("search") ?? "";

  let barang: BarangDenganStok[];

  if (search) {
    barang = db
      .query<BarangDenganStok, [string, string]>(
        `SELECT b.*,
          COALESCE((SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id = b.barang_id), 0)
          - COALESCE((SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id = b.barang_id), 0)
          AS stok
        FROM barang b
        WHERE b.nama_barang LIKE ? OR b.sku LIKE ?
        ORDER BY b.nama_barang ASC`
      )
      .all(`%${search}%`, `%${search}%`);
  } else {
    barang = db
      .query<BarangDenganStok, []>(
        `SELECT b.*,
          COALESCE((SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id = b.barang_id), 0)
          - COALESCE((SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id = b.barang_id), 0)
          AS stok
        FROM barang b
        ORDER BY b.nama_barang ASC`
      )
      .all();
  }

  return Response.json(barang);
}

/**
 * GET /api/barang/:id
 * Response: detail barang + stok + 10 transaksi terakhir (masuk & keluar)
 */
export async function handleDetailBarang(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID barang tidak valid" }, { status: 400 });

  const barang = db
    .query<BarangDenganStok, [number]>(
      `SELECT b.*,
        COALESCE((SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id = b.barang_id), 0)
        - COALESCE((SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id = b.barang_id), 0)
        AS stok
      FROM barang b
      WHERE b.barang_id = ?`
    )
    .get(id);

  if (!barang) {
    return Response.json({ error: "Barang tidak ditemukan" }, { status: 404 });
  }

  // Ambil 10 transaksi terakhir (masuk + keluar)
  const transaksi_masuk = db
    .query(
      `SELECT masuk_id, supplier, jumlah, harga_beli_saat_transaksi, tanggal, keterangan, created_at
       FROM stok_masuk WHERE barang_id = ? ORDER BY created_at DESC LIMIT 10`
    )
    .all(id);

  const transaksi_keluar = db
    .query(
      `SELECT keluar_id, tujuan, alasan, jumlah, harga_jual_saat_transaksi, tanggal, keterangan, created_at
       FROM stok_keluar WHERE barang_id = ? ORDER BY created_at DESC LIMIT 10`
    )
    .all(id);

  return Response.json({ ...barang, transaksi_masuk, transaksi_keluar });
}

/**
 * POST /api/barang
 * Role: admin
 * Body: { nama_barang, sku, kategori, harga_beli, harga_jual, deskripsi? }
 */
export async function handleCreateBarang(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  if (!body.nama_barang || !body.sku || !body.kategori || !body.harga_beli || !body.harga_jual) {
    return Response.json(
      { error: "Nama barang, SKU, kategori, harga beli, dan harga jual wajib diisi" },
      { status: 400 }
    );
  }

  if (body.harga_beli <= 0 || body.harga_jual <= 0) {
    return Response.json({ error: "Harga harus lebih dari 0" }, { status: 400 });
  }

  // Cek duplikat nama_barang
  const existingNama = db
    .query("SELECT barang_id FROM barang WHERE nama_barang = ?")
    .get(body.nama_barang);
  if (existingNama) {
    return Response.json({ error: "Nama barang sudah digunakan" }, { status: 409 });
  }

  // Cek duplikat SKU
  const existingSku = db
    .query("SELECT barang_id FROM barang WHERE sku = ?")
    .get(body.sku);
  if (existingSku) {
    return Response.json({ error: "SKU sudah digunakan" }, { status: 409 });
  }

  const result = db.run(
    "INSERT INTO barang (nama_barang, sku, kategori, harga_beli, harga_jual, deskripsi) VALUES (?, ?, ?, ?, ?, ?)",
    [body.nama_barang, body.sku, body.kategori, body.harga_beli, body.harga_jual, body.deskripsi ?? null]
  );

  return Response.json(
    { barang_id: result.lastInsertRowid, message: "Barang berhasil ditambahkan" },
    { status: 201 }
  );
}

/**
 * PUT /api/barang/:id
 * Role: admin
 * Body: { nama_barang?, sku?, kategori?, harga_beli?, harga_jual?, deskripsi? }
 */
export async function handleUpdateBarang(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID barang tidak valid" }, { status: 400 });

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  const barang = db
    .query<Barang, [number]>("SELECT * FROM barang WHERE barang_id = ?")
    .get(id);

  if (!barang) {
    return Response.json({ error: "Barang tidak ditemukan" }, { status: 404 });
  }

  // Cek duplikat nama jika diubah
  if (body.nama_barang && body.nama_barang !== barang.nama_barang) {
    const existing = db
      .query("SELECT barang_id FROM barang WHERE nama_barang = ?")
      .get(body.nama_barang);
    if (existing) {
      return Response.json({ error: "Nama barang sudah digunakan" }, { status: 409 });
    }
  }

  // Cek duplikat SKU jika diubah
  if (body.sku && body.sku !== barang.sku) {
    const existing = db
      .query("SELECT barang_id FROM barang WHERE sku = ?")
      .get(body.sku);
    if (existing) {
      return Response.json({ error: "SKU sudah digunakan" }, { status: 409 });
    }
  }

  db.run(
    `UPDATE barang
     SET nama_barang = ?, sku = ?, kategori = ?, harga_beli = ?, harga_jual = ?, deskripsi = ?, updated_at = datetime('now')
     WHERE barang_id = ?`,
    [
      body.nama_barang ?? barang.nama_barang,
      body.sku ?? barang.sku,
      body.kategori ?? barang.kategori,
      body.harga_beli ?? barang.harga_beli,
      body.harga_jual ?? barang.harga_jual,
      body.deskripsi !== undefined ? body.deskripsi : barang.deskripsi,
      id,
    ]
  );

  return Response.json({ message: "Barang berhasil diperbarui" });
}

/**
 * DELETE /api/barang/:id
 * Role: admin
 * Tidak bisa hapus jika sudah ada transaksi masuk/keluar
 */
export async function handleDeleteBarang(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID barang tidak valid" }, { status: 400 });

  const barang = db
    .query<Barang, [number]>("SELECT * FROM barang WHERE barang_id = ?")
    .get(id);

  if (!barang) {
    return Response.json({ error: "Barang tidak ditemukan" }, { status: 404 });
  }

  // Cek apakah barang punya transaksi
  const masukCount = db
    .query<{ cnt: number }, [number]>(
      "SELECT COUNT(*) as cnt FROM stok_masuk WHERE barang_id = ?"
    )
    .get(id);

  const keluarCount = db
    .query<{ cnt: number }, [number]>(
      "SELECT COUNT(*) as cnt FROM stok_keluar WHERE barang_id = ?"
    )
    .get(id);

  if ((masukCount?.cnt ?? 0) > 0 || (keluarCount?.cnt ?? 0) > 0) {
    return Response.json(
      { error: "Barang sudah memiliki transaksi, tidak bisa dihapus" },
      { status: 400 }
    );
  }

  db.run("DELETE FROM barang WHERE barang_id = ?", [id]);

  return Response.json({ message: "Barang berhasil dihapus" });
}
