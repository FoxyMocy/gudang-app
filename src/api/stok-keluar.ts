/**
 * stok-keluar.ts - API handler untuk transaksi stok keluar
 *
 * Routes:
 * - GET    /api/stok-keluar      → list transaksi + filter (semua login)
 * - POST   /api/stok-keluar      → input barang keluar (semua login)
 * - DELETE /api/stok-keluar/:id  → hapus transaksi (admin)
 */
import { db } from "../lib/db";
import { requireAuth, requireRole } from "../middleware/auth";
import type { StokKeluar, AlasanKeluar } from "../db/schema";

/** Helper: ambil ID dari URL path */
function getIdFromUrl(req: Request): number {
  const parts = new URL(req.url).pathname.split("/");
  return parseInt(parts[parts.length - 1] ?? "0");
}

/** Daftar alasan valid */
const VALID_ALASAN: AlasanKeluar[] = ["dijual", "transfer", "disposal", "retur"];

/** Interface stok keluar dengan nama barang */
interface StokKeluarDenganBarang extends StokKeluar {
  nama_barang: string;
  sku: string;
}

/**
 * GET /api/stok-keluar
 * Query params: ?alasan=xxx&tanggal_dari=YYYY-MM-DD&sampai=YYYY-MM-DD
 * Response: array transaksi stok keluar + info barang
 */
export async function handleListStokKeluar(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const url = new URL(req.url);
  const alasan = url.searchParams.get("alasan") ?? "";
  const tanggalDari = url.searchParams.get("tanggal_dari") ?? "";
  const tanggalSampai = url.searchParams.get("tanggal_sampai") ?? "";

  let sql = `
    SELECT sk.*, b.nama_barang, b.sku
    FROM stok_keluar sk
    JOIN barang b ON sk.barang_id = b.barang_id
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (alasan) {
    sql += ` AND sk.alasan = ?`;
    params.push(alasan);
  }
  if (tanggalDari) {
    sql += ` AND sk.tanggal >= ?`;
    params.push(tanggalDari);
  }
  if (tanggalSampai) {
    sql += ` AND sk.tanggal <= ?`;
    params.push(tanggalSampai);
  }

  sql += ` ORDER BY sk.created_at DESC`;

  const transaksi = db.query<StokKeluarDenganBarang, typeof params>(sql).all(...params);

  return Response.json(transaksi);
}

/**
 * POST /api/stok-keluar
 * Body: { barang_id, jumlah, harga_jual_saat_transaksi, tujuan, alasan, tanggal, keterangan? }
 * Validasi stok cukup sebelum insert
 */
export async function handleCreateStokKeluar(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  if (!body.barang_id || !body.jumlah || !body.harga_jual_saat_transaksi || !body.tujuan || !body.alasan || !body.tanggal) {
    return Response.json(
      { error: "Barang, jumlah, harga jual, tujuan, alasan, dan tanggal wajib diisi" },
      { status: 400 }
    );
  }

  if (body.jumlah <= 0) {
    return Response.json({ error: "Jumlah harus lebih dari 0" }, { status: 400 });
  }

  if (body.harga_jual_saat_transaksi <= 0) {
    return Response.json({ error: "Harga jual harus lebih dari 0" }, { status: 400 });
  }

  if (!VALID_ALASAN.includes(body.alasan)) {
    return Response.json(
      { error: `Alasan tidak valid. Pilihan: ${VALID_ALASAN.join(", ")}` },
      { status: 400 }
    );
  }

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

  // Validasi stok cukup
  const stokRow = db
    .query<{ stok: number }, [number]>(
      `SELECT
        COALESCE((SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id = ?), 0)
        - COALESCE((SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id = ?), 0)
        AS stok`
    )
    .get(body.barang_id, body.barang_id);

  const stokSaatIni = stokRow?.stok ?? 0;

  if (stokSaatIni < body.jumlah) {
    return Response.json(
      { error: `Stok tidak cukup. Stok saat ini: ${stokSaatIni}, diminta: ${body.jumlah}` },
      { status: 400 }
    );
  }

  const result = db.run(
    `INSERT INTO stok_keluar (barang_id, jumlah, harga_jual_saat_transaksi, tujuan, alasan, tanggal, keterangan, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.barang_id,
      body.jumlah,
      body.harga_jual_saat_transaksi,
      body.tujuan,
      body.alasan,
      body.tanggal,
      body.keterangan ?? null,
      currentUser.user_id,
    ]
  );

  return Response.json(
    { keluar_id: result.lastInsertRowid, message: "Stok keluar berhasil dicatat" },
    { status: 201 }
  );
}

/**
 * DELETE /api/stok-keluar/:id
 * Role: admin
 * Hapus transaksi stok keluar (stok otomatis bertambah karena dihitung dari SUM)
 */
export async function handleDeleteStokKeluar(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID transaksi tidak valid" }, { status: 400 });

  const transaksi = db
    .query<StokKeluar, [number]>("SELECT * FROM stok_keluar WHERE keluar_id = ?")
    .get(id);

  if (!transaksi) {
    return Response.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
  }

  db.run("DELETE FROM stok_keluar WHERE keluar_id = ?", [id]);

  return Response.json({ message: "Transaksi stok keluar berhasil dihapus" });
}
