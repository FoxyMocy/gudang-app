/**
 * stok-masuk.ts - API handler untuk transaksi stok masuk
 *
 * Routes:
 * - GET    /api/stok-masuk      → list transaksi + filter (semua login)
 * - POST   /api/stok-masuk      → input barang masuk (semua login)
 * - DELETE /api/stok-masuk/:id  → hapus transaksi (admin)
 */
import { db } from "../lib/db";
import { requireAuth, requireRole } from "../middleware/auth";
import type { StokMasuk } from "../db/schema";

/** Helper: ambil ID dari URL path */
function getIdFromUrl(req: Request): number {
  const parts = new URL(req.url).pathname.split("/");
  return parseInt(parts[parts.length - 1] ?? "0");
}

/** Interface stok masuk dengan nama barang */
interface StokMasukDenganBarang extends StokMasuk {
  nama_barang: string;
  sku: string;
}

/**
 * GET /api/stok-masuk
 * Query params: ?supplier=xxx&tanggal_dari=YYYY-MM-DD&sampai=YYYY-MM-DD
 * Response: array transaksi stok masuk + info barang
 */
export async function handleListStokMasuk(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const url = new URL(req.url);
  const supplier = url.searchParams.get("supplier") ?? "";
  const tanggalDari = url.searchParams.get("tanggal_dari") ?? "";
  const tanggalSampai = url.searchParams.get("tanggal_sampai") ?? "";

  let sql = `
    SELECT sm.*, b.nama_barang, b.sku
    FROM stok_masuk sm
    JOIN barang b ON sm.barang_id = b.barang_id
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (supplier) {
    sql += ` AND sm.supplier LIKE ?`;
    params.push(`%${supplier}%`);
  }
  if (tanggalDari) {
    sql += ` AND sm.tanggal >= ?`;
    params.push(tanggalDari);
  }
  if (tanggalSampai) {
    sql += ` AND sm.tanggal <= ?`;
    params.push(tanggalSampai);
  }

  sql += ` ORDER BY sm.created_at DESC`;

  const transaksi = db.query<StokMasukDenganBarang, typeof params>(sql).all(...params);

  return Response.json(transaksi);
}

/**
 * POST /api/stok-masuk
 * Body: { barang_id, supplier, jumlah, harga_beli_saat_transaksi, tanggal, keterangan? }
 * Semua user login bisa input
 */
export async function handleCreateStokMasuk(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  if (!body.barang_id || !body.supplier || !body.jumlah || !body.harga_beli_saat_transaksi || !body.tanggal) {
    return Response.json(
      { error: "Barang, supplier, jumlah, harga beli, dan tanggal wajib diisi" },
      { status: 400 }
    );
  }

  if (body.jumlah <= 0) {
    return Response.json({ error: "Jumlah harus lebih dari 0" }, { status: 400 });
  }

  if (body.harga_beli_saat_transaksi <= 0) {
    return Response.json({ error: "Harga beli harus lebih dari 0" }, { status: 400 });
  }

  // Validasi format tanggal YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.tanggal)) {
    return Response.json({ error: "Format tanggal harus YYYY-MM-DD" }, { status: 400 });
  }

  // Validasi barang ada
  const barang = db
    .query("SELECT barang_id FROM barang WHERE barang_id = ?")
    .get(body.barang_id);

  if (!barang) {
    return Response.json({ error: "Barang tidak ditemukan" }, { status: 404 });
  }

  const result = db.run(
    `INSERT INTO stok_masuk (barang_id, supplier, jumlah, harga_beli_saat_transaksi, tanggal, keterangan, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      body.barang_id,
      body.supplier,
      body.jumlah,
      body.harga_beli_saat_transaksi,
      body.tanggal,
      body.keterangan ?? null,
      currentUser.user_id,
    ]
  );

  return Response.json(
    { masuk_id: result.lastInsertRowid, message: "Stok masuk berhasil dicatat" },
    { status: 201 }
  );
}

/**
 * DELETE /api/stok-masuk/:id
 * Role: admin
 * Hapus transaksi stok masuk (stok otomatis berkurang karena dihitung dari SUM)
 */
export async function handleDeleteStokMasuk(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID transaksi tidak valid" }, { status: 400 });

  const transaksi = db
    .query<StokMasuk, [number]>("SELECT * FROM stok_masuk WHERE masuk_id = ?")
    .get(id);

  if (!transaksi) {
    return Response.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
  }

  db.run("DELETE FROM stok_masuk WHERE masuk_id = ?", [id]);

  return Response.json({ message: "Transaksi stok masuk berhasil dihapus" });
}
