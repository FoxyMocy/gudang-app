/**
 * kategori.ts - API handler untuk master data kategori
 *
 * Routes:
 * - GET    /api/kategori      → list semua kategori
 * - POST   /api/kategori      → buat kategori baru (admin)
 * - PUT    /api/kategori/:id  → edit kategori (admin)
 * - DELETE /api/kategori/:id  → hapus kategori (admin)
 */
import { db } from "../lib/db";
import { requireAuth, requireRole } from "../middleware/auth";
import type { Kategori } from "../db/schema";

/**
 * Helper: ambil ID dari URL path.
 */
function getIdFromUrl(req: Request): number {
  const parts = new URL(req.url).pathname.split("/");
  return parseInt(parts[parts.length - 1] ?? "0");
}

/**
 * GET /api/kategori
 * Role: semua user login
 * Response: array kategori
 */
export async function handleListKategori(req: Request): Promise<Response> {
  const user = await requireAuth(req);
  if (user instanceof Response) return user;

  const kategori = db
    .query<Kategori, []>(
      `SELECT kategori_id, nama_kategori, created_at
       FROM kategori
       ORDER BY nama_kategori ASC`
    )
    .all();

  return Response.json(kategori);
}

/**
 * POST /api/kategori
 * Role: admin
 * Body: { nama_kategori }
 * Response: { kategori_id, message }
 */
export async function handleCreateKategori(req: Request): Promise<Response> {
  const user = await requireAuth(req);
  if (user instanceof Response) return user;

  const roleError = requireRole("admin")(user);
  if (roleError) return roleError;

  const body = await req.json().catch(() => null);

  if (!body?.nama_kategori || !body.nama_kategori.trim()) {
    return Response.json(
      { error: "Nama kategori wajib diisi" },
      { status: 400 }
    );
  }

  // Cek duplikat
  const existing = db
    .query("SELECT kategori_id FROM kategori WHERE nama_kategori = ?")
    .get(body.nama_kategori.trim());

  if (existing) {
    return Response.json(
      { error: "Kategori dengan nama tersebut sudah ada" },
      { status: 409 }
    );
  }

  const result = db.run(
    "INSERT INTO kategori (nama_kategori) VALUES (?)",
    [body.nama_kategori.trim()]
  );

  return Response.json(
    { kategori_id: result.lastInsertRowid, message: "Kategori berhasil dibuat" },
    { status: 201 }
  );
}

/**
 * PUT /api/kategori/:id
 * Role: admin
 * Body: { nama_kategori }
 * Response: { message }
 */
export async function handleUpdateKategori(req: Request): Promise<Response> {
  const user = await requireAuth(req);
  if (user instanceof Response) return user;

  const roleError = requireRole("admin")(user);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID kategori tidak valid" }, { status: 400 });

  const body = await req.json().catch(() => null);
  if (!body?.nama_kategori || !body.nama_kategori.trim()) {
    return Response.json(
      { error: "Nama kategori wajib diisi" },
      { status: 400 }
    );
  }

  const kategori = db
    .query<Kategori, [number]>("SELECT * FROM kategori WHERE kategori_id = ?")
    .get(id);

  if (!kategori) {
    return Response.json({ error: "Kategori tidak ditemukan" }, { status: 404 });
  }

  // Cek duplikat (kecuali diri sendiri)
  const existing = db
    .query("SELECT kategori_id FROM kategori WHERE nama_kategori = ? AND kategori_id != ?")
    .get(body.nama_kategori.trim(), id);

  if (existing) {
    return Response.json(
      { error: "Kategori dengan nama tersebut sudah ada" },
      { status: 409 }
    );
  }

  db.run(
    "UPDATE kategori SET nama_kategori = ? WHERE kategori_id = ?",
    [body.nama_kategori.trim(), id]
  );

  return Response.json({ message: "Kategori berhasil diperbarui" });
}

/**
 * DELETE /api/kategori/:id
 * Role: admin
 * Response: { message }
 */
export async function handleDeleteKategori(req: Request): Promise<Response> {
  const user = await requireAuth(req);
  if (user instanceof Response) return user;

  const roleError = requireRole("admin")(user);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID kategori tidak valid" }, { status: 400 });

  const kategori = db
    .query<Kategori, [number]>("SELECT * FROM kategori WHERE kategori_id = ?")
    .get(id);

  if (!kategori) {
    return Response.json({ error: "Kategori tidak ditemukan" }, { status: 404 });
  }

  // Cek apakah masih dipakai oleh barang
  const barangCount = db
    .query<{ count: number }, [string]>(
      "SELECT COUNT(*) as count FROM barang WHERE kategori = ?"
    )
    .get(kategori.nama_kategori);

  if (barangCount && barangCount.count > 0) {
    return Response.json(
      { error: `Kategori masih digunakan oleh ${barangCount.count} barang. Ubah kategori barang terlebih dahulu.` },
      { status: 400 }
    );
  }

  db.run("DELETE FROM kategori WHERE kategori_id = ?", [id]);

  return Response.json({ message: "Kategori berhasil dihapus" });
}
