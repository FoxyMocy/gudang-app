/**
 * users.ts - API handler untuk manajemen user
 *
 * Semua endpoint membutuhkan role admin kecuali GET /api/users/me
 *
 * Routes:
 * - GET    /api/users      → list semua user
 * - POST   /api/users      → buat user baru
 * - PUT    /api/users/:id  → edit user
 * - DELETE /api/users/:id  → hapus user
 */
import { db } from "../lib/db";
import { requireAuth, requireRole } from "../middleware/auth";
import type { User, Role } from "../db/schema";

/** Daftar role valid yang bisa dipilih */
const VALID_ROLES: Role[] = ["admin", "manager", "warehouse_staff"];

/**
 * Helper: ambil ID dari URL path.
 * Contoh: "/api/users/5" → 5
 */
function getIdFromUrl(req: Request): number {
  const parts = new URL(req.url).pathname.split("/");
  return parseInt(parts[parts.length - 1] ?? "0");
}

/**
 * GET /api/users
 * Role: admin
 * Response: array user (tanpa field password)
 */
export async function handleListUsers(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  // Ambil semua user, urutkan dari terbaru
  const users = db
    .query<Omit<User, "password">, []>(
      `SELECT user_id, email, full_name, role, status, created_at, last_login
       FROM users
       ORDER BY created_at DESC`
    )
    .all();

  return Response.json(users);
}

/**
 * POST /api/users
 * Role: admin
 * Body: { email, password, full_name, role }
 * Response: { user_id, message }
 */
export async function handleCreateUser(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const body = await req.json().catch(() => null);

  // Validasi semua field wajib
  if (!body?.email || !body?.password || !body?.full_name || !body?.role) {
    return Response.json(
      { error: "Email, password, nama lengkap, dan role wajib diisi" },
      { status: 400 }
    );
  }

  if (!VALID_ROLES.includes(body.role)) {
    return Response.json(
      { error: `Role tidak valid. Pilihan: ${VALID_ROLES.join(", ")}` },
      { status: 400 }
    );
  }

  if (body.password.length < 8) {
    return Response.json(
      { error: "Password minimal 8 karakter" },
      { status: 400 }
    );
  }

  // Cek duplikat email
  const existing = db
    .query("SELECT user_id FROM users WHERE email = ?")
    .get(body.email);

  if (existing) {
    return Response.json(
      { error: "Email sudah digunakan oleh user lain" },
      { status: 409 } // 409 Conflict
    );
  }

  const hashedPassword = await Bun.password.hash(body.password);

  const result = db.run(
    "INSERT INTO users (email, password, full_name, role) VALUES (?, ?, ?, ?)",
    [body.email, hashedPassword, body.full_name, body.role]
  );

  return Response.json(
    { user_id: result.lastInsertRowid, message: "User berhasil dibuat" },
    { status: 201 }
  );
}

/**
 * PUT /api/users/:id
 * Role: admin
 * Body: { email?, full_name?, role?, status? }
 * Response: { message }
 */
export async function handleUpdateUser(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID user tidak valid" }, { status: 400 });

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  // Cari user yang akan diedit
  const user = db
    .query<User, [number]>("SELECT * FROM users WHERE user_id = ?")
    .get(id);

  if (!user) {
    return Response.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  if (body.role && !VALID_ROLES.includes(body.role)) {
    return Response.json(
      { error: `Role tidak valid. Pilihan: ${VALID_ROLES.join(", ")}` },
      { status: 400 }
    );
  }

  db.run(
    `UPDATE users
     SET email = ?, full_name = ?, role = ?, status = ?, updated_at = datetime('now')
     WHERE user_id = ?`,
    [
      body.email ?? user.email,
      body.full_name ?? user.full_name,
      body.role ?? user.role,
      body.status ?? user.status,
      id,
    ]
  );

  return Response.json({ message: "User berhasil diperbarui" });
}

/**
 * DELETE /api/users/:id
 * Role: admin
 * Response: { message }
 */
export async function handleDeleteUser(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const roleError = requireRole("admin")(currentUser);
  if (roleError) return roleError;

  const id = getIdFromUrl(req);
  if (!id) return Response.json({ error: "ID user tidak valid" }, { status: 400 });

  // Admin tidak boleh hapus akun dirinya sendiri
  if (id === currentUser.user_id) {
    return Response.json(
      { error: "Tidak bisa menghapus akun sendiri" },
      { status: 400 }
    );
  }

  const user = db
    .query<User, [number]>("SELECT * FROM users WHERE user_id = ?")
    .get(id);

  if (!user) {
    return Response.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  db.run("DELETE FROM users WHERE user_id = ?", [id]);

  return Response.json({ message: "User berhasil dihapus" });
}
