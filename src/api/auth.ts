/**
 * auth.ts - API handler untuk autentikasi
 *
 * Routes:
 * - POST /api/auth/login  → login dengan email + password
 * - GET  /api/auth/me     → ambil data user yang sedang login
 * - PUT  /api/auth/me     → update profil dan/atau password
 */
import { db } from "../lib/db";
import { signToken } from "../lib/jwt";
import { requireAuth } from "../middleware/auth";
import type { User } from "../db/schema";

/**
 * POST /api/auth/login
 * Body: { email: string, password: string }
 * Response: { token: string, user: { user_id, email, full_name, role } }
 */
export async function handleLogin(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);

  // Validasi input wajib
  if (!body?.email || !body?.password) {
    return Response.json(
      { error: "Email dan password wajib diisi" },
      { status: 400 }
    );
  }

  // Cari user aktif berdasarkan email
  const user = db
    .query<User, [string]>(
      "SELECT * FROM users WHERE email = ? AND status = 'active'"
    )
    .get(body.email);

  // Pesan error sama untuk email salah dan password salah (security best practice)
  if (!user) {
    return Response.json(
      { error: "Email atau password salah" },
      { status: 401 }
    );
  }

  // Verifikasi password dengan Bun.password (mendukung argon2id)
  const passwordValid = await Bun.password.verify(body.password, user.password);
  if (!passwordValid) {
    return Response.json(
      { error: "Email atau password salah" },
      { status: 401 }
    );
  }

  // Catat waktu login terakhir
  db.run(
    "UPDATE users SET last_login = datetime('now') WHERE user_id = ?",
    [user.user_id]
  );

  // Generate JWT token yang akan dikirim ke client
  const token = await signToken({
    user_id: user.user_id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
  });

  return Response.json({
    token,
    user: {
      user_id: user.user_id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    },
  });
}

/**
 * GET /api/auth/me
 * Header: Authorization: Bearer <token>
 * Response: data user yang sedang login (tanpa password)
 */
export async function handleMe(req: Request): Promise<Response> {
  // Verifikasi token — early return jika tidak valid
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  // Ambil data user terbaru dari database (bukan dari token yang mungkin stale)
  const user = db
    .query<Omit<User, "password">, [number]>(
      `SELECT user_id, email, full_name, role, status, created_at, last_login
       FROM users WHERE user_id = ?`
    )
    .get(currentUser.user_id);

  if (!user) {
    return Response.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  return Response.json(user);
}

/**
 * PUT /api/auth/me
 * Header: Authorization: Bearer <token>
 * Body: { full_name?: string, current_password?: string, new_password?: string, confirm_password?: string }
 * Response: { message: string }
 */
export async function handleUpdateMe(req: Request): Promise<Response> {
  const currentUser = await requireAuth(req);
  if (currentUser instanceof Response) return currentUser;

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Body request tidak valid" }, { status: 400 });

  // Jika user ingin ganti password
  if (body.new_password) {
    if (body.new_password.length < 8) {
      return Response.json(
        { error: "Password baru minimal 8 karakter" },
        { status: 400 }
      );
    }
    if (body.new_password !== body.confirm_password) {
      return Response.json(
        { error: "Konfirmasi password tidak cocok" },
        { status: 400 }
      );
    }

    // Ambil password lama dari database untuk verifikasi
    const user = db
      .query<User, [number]>("SELECT * FROM users WHERE user_id = ?")
      .get(currentUser.user_id);

    if (!user) return Response.json({ error: "User tidak ditemukan" }, { status: 404 });

    const oldPasswordValid = await Bun.password.verify(
      body.current_password ?? "",
      user.password
    );
    if (!oldPasswordValid) {
      return Response.json({ error: "Password lama salah" }, { status: 400 });
    }

    const newHashed = await Bun.password.hash(body.new_password);
    db.run(
      "UPDATE users SET full_name = ?, password = ?, updated_at = datetime('now') WHERE user_id = ?",
      [body.full_name ?? user.full_name, newHashed, currentUser.user_id]
    );
  } else {
    // Hanya update nama tanpa ganti password
    if (!body.full_name) {
      return Response.json({ error: "Nama wajib diisi" }, { status: 400 });
    }
    db.run(
      "UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE user_id = ?",
      [body.full_name, currentUser.user_id]
    );
  }

  return Response.json({ message: "Profil berhasil diperbarui" });
}
