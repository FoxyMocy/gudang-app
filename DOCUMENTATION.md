# Dokumentasi Aplikasi Gudang

## Daftar Isi

1. [Ringkasan](#1-ringkasan)
2. [Teknologi](#2-teknologi)
3. [Struktur Proyek](#3-struktur-proyek)
4. [Arsitektur](#4-arsitektur)
5. [Database](#5-database)
6. [API Reference](#6-api-reference)
7. [Autentikasi & Otorisasi](#7-autentikasi--otorisasi)
8. [Frontend](#8-frontend)
9. [Cara Menjalankan](#9-cara-menjalankan)

---

## 1. Ringkasan

Aplikasi Gudang adalah sistem manajemen gudang (warehouse management system) berbasis web. Aplikasi ini mendistribusikan:

- **Master Data Barang** — CRUD data barang dengan SKU unik
- **Stok Masuk** — pencatatan barang masuk dari supplier
- **Stok Keluar** — pencatatan barang keluar (dijual, transfer, disposal, retur)
- **Dashboard** — ringkasan statistik real-time
- **Manajemen User** — CRUD akun pengguna dengan role-based access

Stok dihitung secara real-time dari selisih `SUM(stok_masuk.jumlah) - SUM(stok_keluar.jumlah)`, bukan disimpan di tabel barang.

---

## 2. Teknologi

| Layer | Teknologi | Keterangan |
|-------|-----------|------------|
| Runtime | **Bun** | HTTP server + bundler + SQLite driver |
| Backend | **Bun.serve()** | HTTP server dengan route definitions |
| Database | **SQLite** (bun:sqlite) | File-based database, WAL mode |
| Auth | **JWT** (jose) | HS256, 8 jam expiry |
| Password | **argon2id** (Bun.password) | Hash & verify built-in |
| Frontend | **React 19** | SPA dengan client-side routing |
| UI | **shadcn/ui** + **Tailwind CSS v4** | Komponen UI + utility-first CSS |
| Icons | **Lucide React** | Icon library |

---

## 3. Struktur Proyek

```
gudang-app/
├── src/
│   ├── index.ts              # Entry point server (route definitions)
│   ├── index.html            # HTML entrypoint untuk bundler
│   ├── index.css             # Global CSS (Tailwind + animasi)
│   ├── frontend.tsx          # React mount point (HMR support)
│   ├── App.tsx               # Root component (routing + auth guard)
│   │
│   ├── api/                  # API handlers (backend)
│   │   ├── auth.ts           # Login, get profile, update profile
│   │   ├── users.ts          # CRUD user (admin only)
│   │   ├── barang.ts         # CRUD barang + stok real-time
│   │   ├── stok-masuk.ts     # Transaksi stok masuk
│   │   ├── stok-keluar.ts    # Transaksi stok keluar
│   │   └── dashboard.ts      # Summary statistik
│   │
│   ├── db/                   # Database layer
│   │   ├── schema.ts         # Tabel definitions + TypeScript interfaces
│   │   └── seed.ts           # Data awal (admin default)
│   │
│   ├── lib/                  # Utilities
│   │   ├── db.ts             # SQLite singleton (WAL mode)
│   │   ├── jwt.ts            # JWT sign/verify helper
│   │   └── utils.ts          # cn() untuk Tailwind class merging
│   │
│   ├── middleware/
│   │   └── auth.ts           # requireAuth() + requireRole() middleware
│   │
│   ├── contexts/
│   │   └── AuthContext.tsx    # React context untuk auth state
│   │
│   ├── pages/                # Halaman frontend
│   │   ├── LoginPage.tsx     # Form login
│   │   ├── DashboardPage.tsx # Statistik + transaksi terbaru
│   │   ├── BarangPage.tsx    # Tabel master barang
│   │   ├── StokMasukPage.tsx # Form & tabel stok masuk
│   │   ├── StokKeluarPage.tsx# Form & tabel stok keluar
│   │   └── UserManagementPage.tsx # CRUD user (admin)
│   │
│   └── components/
│       ├── Layout.tsx        # Sidebar + main content wrapper
│       └── ui/               # shadcn/ui components (auto-generated)
│
├── styles/
│   └── globals.css           # Tailwind config + CSS variables tema
│
├── package.json
├── tsconfig.json
└── gudang.db                 # File database SQLite (auto-created)
```

---

## 4. Arsitektur

### Alur Request

```
Browser → Bun.serve() → Route matching
  ├── /api/* → Handler (src/api/*.ts)
  │     ├── requireAuth(req) → verifikasi JWT
  │     ├── requireRole(...roles) → cek otorisasi
  │     ├── Validasi input
  │     ├── Query SQLite (src/lib/db.ts)
  │     └── Response JSON
  │
  └── /* → index.html → React SPA
        ├── AuthContext → cek token di localStorage
        ├── LoginPage (jika tidak ada token)
        └── Layout + Pages (jika ada token)
```

### Singleton Pattern

Database menggunakan singleton pattern (`src/lib/db.ts`): satu instance `Database` dipakai di seluruh handler. Menghindari koneksi duplikat ke file SQLite.

### Stok Real-Time

Stok tidak disimpan di tabel `barang`. Dihitung setiap query:

```sql
SELECT
  COALESCE(SUM(stok_masuk.jumlah), 0)
  - COALESCE(SUM(stok_keluar.jumlah), 0)
  AS stok
FROM barang
```

Kelebihan: konsisten, tidak perlu sync. Kekurangan: query lebih berat untuk data besar.

---

## 5. Database

### Tabel `users`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `user_id` | INTEGER PK | Auto-increment |
| `email` | TEXT UNIQUE | Email login |
| `password` | TEXT | Hash argon2id |
| `full_name` | TEXT | Nama lengkap |
| `role` | TEXT | `admin` / `manager` / `warehouse_staff` |
| `status` | TEXT | `active` / `inactive` (default: active) |
| `created_at` | TEXT | Timestamp buat |
| `updated_at` | TEXT | Timestamp update terakhir |
| `last_login` | TEXT | Timestamp login terakhir |

### Tabel `barang`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `barang_id` | INTEGER PK | Auto-increment |
| `nama_barang` | TEXT UNIQUE | Nama barang |
| `sku` | TEXT UNIQUE | Stock Keeping Unit |
| `kategori` | TEXT | Kategori barang |
| `harga_beli` | REAL | Harga beli default (> 0) |
| `harga_jual` | REAL | Harga jual default (> 0) |
| `deskripsi` | TEXT | Deskripsi opsional |
| `created_at` | TEXT | Timestamp buat |
| `updated_at` | TEXT | Timestamp update terakhir |

### Tabel `stok_masuk`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `masuk_id` | INTEGER PK | Auto-increment |
| `barang_id` | INTEGER FK | → `barang.barang_id` (ON DELETE RESTRICT) |
| `supplier` | TEXT | Nama supplier |
| `jumlah` | INTEGER | Jumlah unit (> 0) |
| `harga_beli_saat_transaksi` | REAL | Harga aktual saat transaksi (> 0) |
| `tanggal` | TEXT | Tanggal transaksi (YYYY-MM-DD) |
| `keterangan` | TEXT | Catatan opsional |
| `created_by` | INTEGER FK | → `users.user_id` |
| `created_at` | TEXT | Timestamp buat |

### Tabel `stok_keluar`

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `keluar_id` | INTEGER PK | Auto-increment |
| `barang_id` | INTEGER FK | → `barang.barang_id` (ON DELETE RESTRICT) |
| `jumlah` | INTEGER | Jumlah unit (> 0) |
| `harga_jual_saat_transaksi` | REAL | Harga aktual saat transaksi (> 0) |
| `tujuan` | TEXT | Customer / departemen tujuan |
| `alasan` | TEXT | `dijual` / `transfer` / `disposal` / `retur` |
| `tanggal` | TEXT | Tanggal transaksi (YYYY-MM-DD) |
| `keterangan` | TEXT | Catatan opsional |
| `created_by` | INTEGER FK | → `users.user_id` |
| `created_at` | TEXT | Timestamp buat |

### Relasi

```
users (1) ──── (N) stok_masuk     (created_by)
users (1) ──── (N) stok_keluar    (created_by)
barang (1) ──── (N) stok_masuk    (barang_id)
barang (1) ──── (N) stok_keluar   (barang_id)
```

### Constraints

- `ON DELETE RESTRICT` — barang/user tidak bisa dihapus jika punya transaksi
- `CHECK(jumlah > 0)` — jumlah harus positif
- `CHECK(harga > 0)` — harga harus positif
- `CHECK(tanggal GLOB '????-??-??')` — format tanggal valid
- Foreign keys diaktifkan via `PRAGMA foreign_keys = ON`

---

## 6. API Reference

Semua endpoint (kecuali login) membutuhkan header:
```
Authorization: Bearer <token>
```

### Auth

#### `POST /api/auth/login`

Login dan dapatkan JWT token.

**Request Body:**
```json
{
  "email": "admin@gudang.com",
  "password": "admin123"
}
```

**Response 200:**
```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "user_id": 1,
    "email": "admin@gudang.com",
    "full_name": "Administrator",
    "role": "admin"
  }
}
```

**Error 401:** `{ "error": "Email atau password salah" }`

---

#### `GET /api/auth/me`

Ambil data user yang sedang login.

**Response 200:**
```json
{
  "user_id": 1,
  "email": "admin@gudang.com",
  "full_name": "Administrator",
  "role": "admin",
  "status": "active",
  "created_at": "2024-01-01 00:00:00",
  "last_login": "2024-01-15 08:30:00"
}
```

---

#### `PUT /api/auth/me`

Update profil dan/atau password.

**Request Body:**
```json
{
  "full_name": "Nama Baru",
  "current_password": "admin123",
  "new_password": "passwordbaru123",
  "confirm_password": "passwordbaru123"
}
```

- `full_name` wajib jika tidak ganti password
- `current_password` + `new_password` + `confirm_password` wajib jika ganti password
- Password minimal 8 karakter

**Response 200:** `{ "message": "Profil berhasil diperbarui" }`

---

### Users (Admin Only)

#### `GET /api/users`

List semua user.

**Response 200:** Array of user objects (tanpa password).

---

#### `POST /api/users`

Buat user baru.

**Request Body:**
```json
{
  "email": "user@gudang.com",
  "password": "password123",
  "full_name": "Nama User",
  "role": "warehouse_staff"
}
```

**Role valid:** `admin`, `manager`, `warehouse_staff`

**Response 201:** `{ "user_id": 5, "message": "User berhasil dibuat" }`

**Error 409:** `{ "error": "Email sudah digunakan oleh user lain" }`

---

#### `PUT /api/users/:id`

Edit user.

**Request Body:**
```json
{
  "email": "baru@gudang.com",
  "full_name": "Nama Baru",
  "role": "manager",
  "status": "inactive"
}
```

Semua field opsional — hanya field yang dikirim yang diupdate.

---

#### `DELETE /api/users/:id`

Hapus user.

**Batasan:** Admin tidak bisa hapus akun sendiri.

**Response 200:** `{ "message": "User berhasil dihapus" }`

---

### Barang

#### `GET /api/barang`

List semua barang dengan stok real-time.

**Query Params:**
- `?search=xxx` — filter by nama_barang atau SKU (LIKE match)

**Response 200:**
```json
[
  {
    "barang_id": 1,
    "nama_barang": "Laptop Asus",
    "sku": "LP-ASUS-001",
    "kategori": "Elektronik",
    "harga_beli": 8000000,
    "harga_jual": 9500000,
    "deskripsi": "Laptop Asus ROG",
    "stok": 25,
    "created_at": "2024-01-01 00:00:00",
    "updated_at": null
  }
]
```

---

#### `GET /api/barang/:id`

Detail barang + 10 transaksi terakhir.

**Response 200:**
```json
{
  "barang_id": 1,
  "nama_barang": "Laptop Asus",
  "stok": 25,
  "transaksi_masuk": [...],
  "transaksi_keluar": [...]
}
```

---

#### `POST /api/barang` (Admin)

Tambah barang baru.

**Request Body:**
```json
{
  "nama_barang": "Laptop Asus",
  "sku": "LP-ASUS-001",
  "kategori": "Elektronik",
  "harga_beli": 8000000,
  "harga_jual": 9500000,
  "deskripsi": "Laptop Asus ROG"
}
```

**Response 201:** `{ "barang_id": 1, "message": "Barang berhasil ditambahkan" }`

---

#### `PUT /api/barang/:id` (Admin)

Edit barang. Semua field opsional.

---

#### `DELETE /api/barang/:id` (Admin)

Hapus barang. **Tidak bisa** jika sudah ada transaksi terkait.

---

### Stok Masuk

#### `GET /api/stok-masuk`

List transaksi stok masuk.

**Query Params:**
- `?supplier=xxx` — filter by supplier (LIKE match)
- `?tanggal_dari=YYYY-MM-DD` — filter dari tanggal
- `?tanggal_sampai=YYYY-MM-DD` — filter sampai tanggal

**Response 200:** Array transaksi dengan `nama_barang` dan `sku`.

---

#### `POST /api/stok-masuk`

Input barang masuk. Semua user login bisa.

**Request Body:**
```json
{
  "barang_id": 1,
  "supplier": "PT Supplier Jaya",
  "jumlah": 10,
  "harga_beli_saat_transaksi": 8000000,
  "tanggal": "2024-01-15",
  "keterangan": "Pengadaan Q1"
}
```

**Response 201:** `{ "masuk_id": 1, "message": "Stok masuk berhasil dicatat" }`

---

#### `DELETE /api/stok-masuk/:id` (Admin)

Hapus transaksi stok masuk. Stok otomatis berkurang karena dihitung dari SUM.

---

### Stok Keluar

#### `GET /api/stok-keluar`

List transaksi stok keluar.

**Query Params:**
- `?alasan=xxx` — filter by alasan (`dijual`/`transfer`/`disposal`/`retur`)
- `?tanggal_dari=YYYY-MM-DD` — filter dari tanggal
- `?tanggal_sampai=YYYY-MM-DD` — filter sampai tanggal

---

#### `POST /api/stok-keluar`

Input barang keluar. Semua user login bisa.

**Request Body:**
```json
{
  "barang_id": 1,
  "jumlah": 5,
  "harga_jual_saat_transaksi": 9500000,
  "tujuan": "PT Customer Sejahtera",
  "alasan": "dijual",
  "tanggal": "2024-01-15",
  "keterangan": "Order #1234"
}
```

**Validasi khusus:** Stok harus cukup sebelum insert. Jika tidak:
```json
{ "error": "Stok tidak cukup. Stok saat ini: 3, diminta: 5" }
```

**Response 201:** `{ "keluar_id": 1, "message": "Stok keluar berhasil dicatat" }`

---

#### `DELETE /api/stok-keluar/:id` (Admin)

Hapus transaksi stok keluar. Stok otomatis bertambah.

---

### Dashboard

#### `GET /api/dashboard`

Ringkasan statistik.

**Response 200:**
```json
{
  "total_barang": 50,
  "stok_masuk_hari_ini": 100,
  "stok_keluar_hari_ini": 45,
  "barang_stok_rendah": [
    { "barang_id": 3, "nama_barang": "Mouse Logitech", "sku": "MS-LOG-001", "stok": 2 }
  ],
  "transaksi_terbaru": [
    { "tipe": "masuk", "nama_barang": "Keyboard", "jumlah": 20, "tanggal": "2024-01-15", "created_at": "..." }
  ]
}
```

- `barang_stok_rendah` — barang dengan stok ≤ 10
- `transaksi_terbaru` — 10 transaksi terakhir (masuk + keluar digabung)

---

## 7. Autentikasi & Otorisasi

### Alur Autentikasi

```
1. User login → POST /api/auth/login { email, password }
2. Server verifikasi password (argon2id)
3. Server generate JWT (HS256, 8 jam expiry)
4. Client simpan token di localStorage
5. Client kirim token di header: Authorization: Bearer <token>
6. Server verifikasi token di setiap request (requireAuth middleware)
```

### Role-Based Access Control

| Role | Akses |
|------|-------|
| `admin` | Semua endpoint + user management + hapus transaksi |
| `manager` | Dashboard, barang (read), stok masuk/keluar (CRUD) |
| `warehouse_staff` | Dashboard, barang (read), stok masuk/keluar (CRUD) |

### Middleware Pattern

```typescript
// Di setiap handler:
const currentUser = await requireAuth(req);
if (currentUser instanceof Response) return currentUser; // 401

const roleError = requireRole("admin")(currentUser);
if (roleError) return roleError; // 403
```

### JWT Payload

```typescript
{
  user_id: number,
  email: string,
  role: string,
  full_name: string,
  iat: number,      // issued at
  exp: number       // expiry (8 jam dari iat)
}
```

---

## 8. Frontend

### Alur Rendering

```
index.html
  └── frontend.tsx (mount React)
        └── App.tsx
              └── AuthProvider (context)
                    └── AppContent
                          ├── isLoading → "Memuat..."
                          ├── !user → LoginPage
                          └── user → Layout + Pages
```

### State Management

- **AuthContext** — menyimpan `user`, `token`, `login()`, `logout()`
- Token dan user disimpan di `localStorage` untuk persistensi
- State halaman (`currentPage`) disimpan di `App.tsx` via `useState`

### Komponen Pages

| Page | File | Keterangan |
|------|------|------------|
| Login | `LoginPage.tsx` | Form email + password |
| Dashboard | `DashboardPage.tsx` | 4 card statistik + 2 tabel |
| Master Barang | `BarangPage.tsx` | Tabel + search + form CRUD |
| Stok Masuk | `StokMasukPage.tsx` | Form input + tabel + filter |
| Stok Keluar | `StokKeluarPage.tsx` | Form input + tabel + filter |
| Kelola User | `UserManagementPage.tsx` | Tabel + form CRUD (admin only) |

### Layout

- **Sidebar** — navigasi fixed 256px width, gradient background
- **Main content** — flex-1, scrollable, padding 24px
- Sidebar menyembunyikan menu "Kelola User" untuk non-admin

### Styling

- Tailwind CSS v4 dengan tema `new-york` (shadcn/ui)
- CSS variables untuk warna tema di `styles/globals.css`
- `cn()` utility dari `@/lib/utils` untuk merge class names
- Background animasi logo Bun (opacity 5%, bisa dimatikan dengan `prefers-reduced-motion`)

---

## 9. Cara Menjalankan

### Prerequisites

- [Bun](https://bun.sh) v1.0+

### Install & Run

```bash
# Install dependencies
bun install

# Jalankan development server (HMR di http://localhost:3082)
bun dev

# Jalankan production server
bun start

# Build ke dist/
bun run build
```

### Akun Default

| Email | Password | Role |
|-------|----------|------|
| admin@gudang.com | admin123 | admin |

Database SQLite (`gudang.db`) otomatis dibuat saat pertama kali dijalankan.
