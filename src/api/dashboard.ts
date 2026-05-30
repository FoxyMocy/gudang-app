/**
 * dashboard.ts - API handler untuk data dashboard
 *
 * Route:
 * - GET /api/dashboard → summary stats (semua login)
 */
import { db } from "../lib/db";
import { requireAuth } from "../middleware/auth";

/**
 * GET /api/dashboard
 * Response: { total_barang, stok_masuk_hari_ini, stok_keluar_hari_ini, barang_stok_rendah }
 */
export async function handleDashboard(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const today = new Date().toISOString().split("T")[0];

  const totalBarang = db
    .query<{ cnt: number }, []>("SELECT COUNT(*) as cnt FROM barang")
    .get();

  const stokMasukHariIni = db
    .query<{ cnt: number }, [string]>(
      "SELECT COALESCE(SUM(jumlah), 0) as cnt FROM stok_masuk WHERE tanggal = ?"
    )
    .get(today);

  const stokKeluarHariIni = db
    .query<{ cnt: number }, [string]>(
      "SELECT COALESCE(SUM(jumlah), 0) as cnt FROM stok_keluar WHERE tanggal = ?"
    )
    .get(today);

  const barangStokRendah = db
    .query<{ barang_id: number; nama_barang: string; sku: string; stok: number }, []>(
      `SELECT * FROM (
        SELECT b.barang_id, b.nama_barang, b.sku,
          COALESCE((SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id = b.barang_id), 0)
          - COALESCE((SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id = b.barang_id), 0)
          AS stok
        FROM barang b
      ) WHERE stok <= 10
      ORDER BY stok ASC`
    )
    .all();

  const transaksiTerbaru = db
    .query(
      `SELECT * FROM (
        SELECT 'masuk' as tipe, sm.masuk_id as id, b.nama_barang, sm.jumlah, sm.tanggal, sm.created_at
        FROM stok_masuk sm JOIN barang b ON sm.barang_id = b.barang_id
        UNION ALL
        SELECT 'keluar' as tipe, sk.keluar_id as id, b.nama_barang, sk.jumlah, sk.tanggal, sk.created_at
        FROM stok_keluar sk JOIN barang b ON sk.barang_id = b.barang_id
      ) ORDER BY created_at DESC LIMIT 10`
    )
    .all();

  return Response.json({
    total_barang: totalBarang?.cnt ?? 0,
    stok_masuk_hari_ini: stokMasukHariIni?.cnt ?? 0,
    stok_keluar_hari_ini: stokKeluarHariIni?.cnt ?? 0,
    barang_stok_rendah: barangStokRendah,
    transaksi_terbaru: transaksiTerbaru,
  });
}
