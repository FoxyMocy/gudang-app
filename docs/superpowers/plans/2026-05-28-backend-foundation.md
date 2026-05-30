# Backend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setup Bun backend dengan SQLite database, auth JWT, dan user management API lengkap.

**Architecture:** Bun HTTP server sebagai fullstack runtime. SQLite via `bun:sqlite` (built-in, tanpa install extra). JWT via `jose`. Password hashing via `Bun.password` (built-in argon2id). API routes diregistrasi di `src/index.ts`. Tidak ada approval workflow — stok langsung update saat input.

**Tech Stack:** Bun, bun:sqlite, jose (JWT), Bun.password (argon2id hashing), TypeScript

---

## File Map

| File | Status | Tanggung Jawab |
|------|--------|----------------|
| `src/lib/db.ts` | CREATE | SQLite singleton + pragma setup |
| `src/db/schema.ts` | CREATE | CREATE TABLE SQL + TypeScript interface untuk semua tabel |
| `src/db/seed.ts` | CREATE | Insert admin user default jika belum ada |
| `src/lib/jwt.ts` | CREATE | signToken() + verifyToken() helpers |
| `src/middleware/auth.ts` | CREATE | requireAuth() + requireRole() — dipakai semua API handler |
| `src/api/auth.ts` | CREATE | POST /api/auth/login, GET /api/auth/me, PUT /api/auth/me |
| `src/api/users.ts` | CREATE | CRUD /api/users — admin only |
| `src/index.ts` | MODIFY | Import + register semua route baru |

---

## Task 1: Install Dependency + Buat Struktur Direktori

**Files:**
- Modify: `package.json` (via bun add)

- [ ] **Step 1: Install jose untuk JWT**

```powershell
cd "F:\Kuliah\Semester 2\Algoritma dan Pemrograman II\Tugas\gudang-app"
bun add jose
```

Expected output: `bun add v...` dan jose muncul di `dependencies` dalam `package.json`.

- [ ] **Step 2: Buat direktori yang dibutuhkan**

```powershell
New-Item -ItemType Directory -Force "src\lib"
New-Item -ItemType Directory -Force "src\db"
New-Item -ItemType Directory -Force "src\middleware"
New-Item -ItemType Directory -Force "src\api"
```

---

## Task 2: Database Singleton + Schema

**Files:**
- Create: `src/lib/db.ts`
- Create: `src/db/schema.ts`

- [ ] **Step 1: Buat `src/lib/db.ts`**

```typescript
/**
 * db.ts - SQLite database singleton
 * 
 * Membuat satu instance database yang dipakai di seluruh aplikasi.
 * Singleton pattern mencegah koneksi duplikat ke file database.
 */
import { Database } from "bun:sqlite";
import { join } from "path";

// Path file database di root project
const dbPath = join(process.cwd(), "gudang.db");

// Buat atau buka file database SQLite
export const db = new Database(dbPath, { create: true });

// WAL mode: performa lebih baik untuk banyak pembaca bersamaan
db.exec("PRAGMA journal_mode = WAL;");

// Foreign key constraint: pastikan relasi antar tabel dijaga oleh SQLite
db.exec("PRAGMA foreign_keys = ON;");
```

- [ ] **Step 2: Buat `src/db/schema.ts`**

```typescript
/**
 * schema.ts - Definisi tabel database dan tipe TypeScript
 * 
 * Berisi:
 * 1. TypeScript interface untuk setiap tabel (untuk type safety)
 * 2. Fungsi createTables() yang membuat tabel jika belum ada
 */
import { db } from "../lib/db";

// Tipe role yang tersedia di sistem
export type Role = "admin" | "manager" | "warehouse_staff";

// Tipe status user
export type UserStatus = "active" | "inactive";

// Tipe alasan stok keluar
export type AlasanKeluar = "dijual" | "transfer" | "disposal" | "retur";

/** Interface untuk tabel users */
export interface User {
  user_id: number;
  email: string;
  password: string;        // disimpan sebagai hash argon2id
  full_name: string;
  role: Role;
  status: UserStatus;
  created_at: string;
  updated_at: string | null;
  last_login: string | null;
}

/** Interface untuk tabel barang */
export interface Barang {
  barang_id: number;
  nama_barang: string;
  sku: string;             // Stock Keeping Unit - kode unik barang
  kategori: string;
  harga_beli: number;      // harga beli default dari supplier
  harga_jual: number;      // harga jual default ke customer
  deskripsi: string | null;
  created_at: string;
  updated_at: string | null;
}

/** Interface untuk tabel stok_masuk */
export interface StokMasuk {
  masuk_id: number;
  barang_id: number;
  supplier: string;
  jumlah: number;
  harga_beli_saat_transaksi: number;  // harga aktual saat transaksi (bisa beda dari master)
  tanggal: string;
  keterangan: string | null;
  created_by: number;      // user_id yang input transaksi
  created_at: string;
}

/** Interface untuk tabel stok_keluar */
export interface StokKeluar {
  keluar_id: number;
  barang_id: number;
  jumlah: number;
  harga_jual_saat_transaksi: number;  // harga aktual saat transaksi
  tujuan: string;          // nama customer / departemen tujuan
  alasan: AlasanKeluar;
  tanggal: string;
  keterangan: string | null;
  created_by: number;
  created_at: string;
}

/**
 * Membuat semua tabel database jika belum ada.
 * Dipanggil sekali saat server start.
 * IF NOT EXISTS memastikan tidak error jika tabel sudah ada.
 */
export function createTables(): void {
  // Tabel users: menyimpan semua akun pengguna aplikasi
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id   INTEGER PRIMARY KEY AUTOINCREMENT,
      email     TEXT    UNIQUE NOT NULL,
      password  TEXT    NOT NULL,
      full_name TEXT    NOT NULL,
      role      TEXT    NOT NULL CHECK(role IN ('admin', 'manager', 'warehouse_staff')),
      status    TEXT    NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT   NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      last_login TEXT
    );
  `);

  // Tabel barang: master data semua barang di gudang
  db.exec(`
    CREATE TABLE IF NOT EXISTS barang (
      barang_id   INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_barang TEXT    UNIQUE NOT NULL,
      sku         TEXT    UNIQUE NOT NULL,
      kategori    TEXT    NOT NULL,
      harga_beli  REAL    NOT NULL CHECK(harga_beli > 0),
      harga_jual  REAL    NOT NULL CHECK(harga_jual > 0),
      deskripsi   TEXT,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT
    );
  `);

  // Tabel stok_masuk: semua transaksi barang masuk ke gudang
  db.exec(`
    CREATE TABLE IF NOT EXISTS stok_masuk (
      masuk_id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      barang_id                  INTEGER NOT NULL REFERENCES barang(barang_id),
      supplier                   TEXT    NOT NULL,
      jumlah                     INTEGER NOT NULL CHECK(jumlah > 0),
      harga_beli_saat_transaksi  REAL    NOT NULL CHECK(harga_beli_saat_transaksi > 0),
      tanggal                    TEXT    NOT NULL,
      keterangan                 TEXT,
      created_by                 INTEGER NOT NULL REFERENCES users(user_id),
      created_at                 TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Tabel stok_keluar: semua transaksi barang keluar dari gudang
  db.exec(`
    CREATE TABLE IF NOT EXISTS stok_keluar (
      keluar_id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      barang_id                  INTEGER NOT NULL REFERENCES barang(barang_id),
      jumlah                     INTEGER NOT NULL CHECK(jumlah > 0),
      harga_jual_saat_transaksi  REAL    NOT NULL CHECK(harga_jual_saat_transaksi > 0),
      tujuan                     TEXT    NOT NULL,
      alasan                     TEXT    NOT NULL CHECK(alasan IN ('dijual', 'transfer', 'disposal', 'retur')),
      tanggal                    TEXT    NOT NULL,
      keterangan                 TEXT,
      created_by                 INTEGER NOT NULL REFERENCES users(user_id),
      created_at                 TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `);

  console.log("✅ Database tables ready");
}
```

- [ ] **Step 3: Commit**

```
git add src/lib/db.ts src/db/schema.ts
git commit -m "feat: add SQLite singleton and database schema"
```

---

## Task 3: Seed Data + JWT Helpers

**Files:**
- Create: `src/db/seed.ts`
- Create: `src/lib/jwt.ts`

- [ ] **Step 1: Buat `src/db/seed.ts`**

```typescript
/**
 * seed.ts - Data awal database
 * 
 * Membuat akun admin default jika belum ada.
 * Dipanggil sekali saat server start, setelah createTables().
 * Idempotent: aman dipanggil berkali-kali.
 */
import { db } from "../lib/db";

export async function seedDatabase(): Promise<void> {
  // Cek apakah admin sudah ada — jika ya, skip seeding
  const existing = db.query("SELECT user_id FROM users WHERE email = ?")
    .get("admin@gudang.com");

  if (existing) return;

  // Hash password dengan argon2id via Bun.password (built-in)
  const hashedPassword = await Bun.password.hash("admin123");

  db.run(
    "INSERT INTO users (email, password, full_name, role) VALUES (?, ?, ?, ?)",
    ["admin@gudang.com", hashedPassword, "Administrator", "admin"]
  );

  console.log("✅ Seed: Admin default dibuat → admin@gudang.com / admin123");
}
```

- [ ] **Step 2: Buat `src/lib/jwt.ts`**

```typescript
/**
 * jwt.ts - Helper untuk JSON Web Token
 * 
 * JWT digunakan untuk autentikasi stateless:
 * - Server sign token saat login
 * - Client kirim token di header setiap request
 * - Server verifikasi token tanpa perlu cek database
 */
import { SignJWT, jwtVerify } from "jose";

// Secret key untuk sign/verify token — dalam production gunakan env variable panjang
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "gudang-app-secret-key-ganti-di-production-2024"
);

/** Data yang disimpan di dalam JWT payload */
export interface JWTPayload {
  user_id: number;
  email: string;
  role: string;
  full_name: string;
}

/**
 * Buat JWT token baru.
 * Token berlaku selama 8 jam (satu hari kerja).
 * @param payload - Data user yang akan disimpan di token
 * @returns JWT string
 */
export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })   // algoritma HMAC SHA-256
    .setIssuedAt()                           // waktu token dibuat
    .setExpirationTime("8h")                 // token expired setelah 8 jam
    .sign(JWT_SECRET);
}

/**
 * Verifikasi dan decode JWT token.
 * Throws error jika token tidak valid atau sudah expired.
 * @param token - JWT string dari header Authorization
 * @returns Payload berisi data user
 */
export async function verifyToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, JWT_SECRET);
  return payload as unknown as JWTPayload;
}
```

- [ ] **Step 3: Commit**

```
git add src/db/seed.ts src/lib/jwt.ts
git commit -m "feat: add database seed and JWT helpers"
```

---

## Task 4: Auth Middleware + Auth API

**Files:**
- Create: `src/middleware/auth.ts`
- Create: `src/api/auth.ts`

- [ ] **Step 1: Buat `src/middleware/auth.ts`**

```typescript
/**
 * auth.ts - Middleware autentikasi dan otorisasi
 * 
 * Dua fungsi utama:
 * 1. requireAuth() — verifikasi JWT, kembalikan data user atau error response
 * 2. requireRole() — cek apakah user punya role yang diizinkan
 * 
 * Pattern penggunaan di handler:
 *   const user = await requireAuth(req);
 *   if (user instanceof Response) return user;  // early return jika error
 *   
 *   const err = requireRole("admin")(user);
 *   if (err) return err;
 */
import { verifyToken, type JWTPayload } from "../lib/jwt";
import type { Role } from "../db/schema";

/**
 * Ekstrak Bearer token dari header Authorization.
 * Format header: "Authorization: Bearer <token>"
 */
function extractToken(req: Request): string | null {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice(7); // Hapus prefix "Bearer "
}

/**
 * Middleware: verifikasi JWT dari request.
 * @returns JWTPayload jika valid, Response 401 jika tidak valid
 */
export async function requireAuth(req: Request): Promise<JWTPayload | Response> {
  const token = extractToken(req);

  if (!token) {
    return Response.json(
      { error: "Token tidak ditemukan. Login terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    return await verifyToken(token);
  } catch {
    // Token invalid (signature salah) atau expired
    return Response.json(
      { error: "Token tidak valid atau sudah expired. Silakan login ulang." },
      { status: 401 }
    );
  }
}

/**
 * Middleware factory: cek role user.
 * Mengembalikan fungsi yang menerima user dan cek rolenya.
 * @param roles - Satu atau lebih role yang diizinkan
 * @returns null jika role valid, Response 403 jika tidak diizinkan
 * 
 * Contoh: requireRole("admin", "manager")(user)
 */
export function requireRole(...roles: Role[]) {
  return (user: JWTPayload): Response | null => {
    if (!roles.includes(user.role as Role)) {
      return Response.json(
        { error: `Akses ditolak. Fitur ini hanya untuk: ${roles.join(", ")}` },
        { status: 403 }
      );
    }
    return null; // null = akses diizinkan
  };
}
```

- [ ] **Step 2: Buat `src/api/auth.ts`**

```typescript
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
```

- [ ] **Step 3: Commit**

```
git add src/middleware/auth.ts src/api/auth.ts
git commit -m "feat: add auth middleware and auth API handlers"
```

---

## Task 5: User Management API + Register Semua Routes

**Files:**
- Create: `src/api/users.ts`
- Modify: `src/index.ts`

- [ ] **Step 1: Buat `src/api/users.ts`**

```typescript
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
```

- [ ] **Step 2: Replace `src/index.ts` dengan versi baru yang register semua routes**

```typescript
/**
 * index.ts - Entry point Bun server
 * 
 * Tugas file ini:
 * 1. Inisialisasi database (buat tabel + seed data)
 * 2. Daftarkan semua API routes
 * 3. Serve frontend React untuk semua route non-API
 */
import { serve } from "bun";
import index from "./index.html";
import { createTables } from "./db/schema";
import { seedDatabase } from "./db/seed";
import { handleLogin, handleMe, handleUpdateMe } from "./api/auth";
import { handleListUsers, handleCreateUser, handleUpdateUser, handleDeleteUser } from "./api/users";

// Inisialisasi database saat server pertama start
createTables();
await seedDatabase();

const server = serve({
  routes: {
    // ─── Auth ──────────────────────────────────────────────
    "/api/auth/login": {
      POST: handleLogin,   // login, dapat token
    },
    "/api/auth/me": {
      GET: handleMe,       // ambil data diri sendiri
      PUT: handleUpdateMe, // update profil / ganti password
    },

    // ─── User Management (admin only) ──────────────────────
    "/api/users": {
      GET: handleListUsers,   // list semua user
      POST: handleCreateUser, // buat user baru
    },
    "/api/users/:id": {
      PUT: handleUpdateUser,    // edit user berdasarkan ID
      DELETE: handleDeleteUser, // hapus user berdasarkan ID
    },

    // ─── Frontend SPA ──────────────────────────────────────
    // Semua route yang tidak match API dikembalikan ke React
    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,     // Hot Module Replacement: auto-reload saat save file
    console: true, // Mirror console.log browser ke terminal server
  },
});

console.log(`🚀 Server berjalan di ${server.url}`);
```

- [ ] **Step 3: Jalankan server dan test manual**

```powershell
bun dev
```

Expected output:
```
✅ Database tables ready
✅ Seed: Admin default dibuat → admin@gudang.com / admin123
🚀 Server berjalan di http://localhost:3000/
```

Test login via curl (buka terminal baru):
```powershell
# Test login — harus dapat token
Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"admin@gudang.com","password":"admin123"}'

# Simpan token, lalu test GET /api/auth/me
$token = (Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"admin@gudang.com","password":"admin123"}').token
Invoke-RestMethod -Uri "http://localhost:3000/api/auth/me" -Headers @{Authorization="Bearer $token"}

# Test list users
Invoke-RestMethod -Uri "http://localhost:3000/api/users" -Headers @{Authorization="Bearer $token"}
```

Expected: login mengembalikan `{ token: "...", user: {...} }`, me mengembalikan data user, users mengembalikan array.

- [ ] **Step 4: Commit final**

```
git add src/api/users.ts src/index.ts
git commit -m "feat: add user management API and register all Plan 1 routes"
```

---

## Checklist Spec Coverage

| Requirement (PRD §3.1 + §5.1) | Task |
|-------------------------------|------|
| Login email & password | Task 4 - handleLogin |
| Password hashing (bcrypt/argon2) | Task 4 - Bun.password.hash |
| JWT auth | Task 3 - jwt.ts |
| Role assignment (admin/manager/staff) | Task 2 - schema CHECK constraint |
| Register user by admin | Task 5 - handleCreateUser |
| List semua user | Task 5 - handleListUsers |
| Edit user | Task 5 - handleUpdateUser |
| Delete user (bukan diri sendiri) | Task 5 - handleDeleteUser |
| Edit profil + change password | Task 4 - handleUpdateMe |
| Password min 8 karakter | Task 5 - validasi createUser, Task 4 - validasi updateMe |
| Email unique | Task 2 - UNIQUE constraint + Task 5 - cek duplikat |
| RBAC: user management = admin only | Task 5 - requireRole("admin") |
