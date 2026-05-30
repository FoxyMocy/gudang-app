# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# APLIKASI MANAJEMEN GUDANG

**Product:** Warehouse Management System
**Version:** 1.0
**Date:** Januari 2024
**Status:** Draft

---

## 1. EXECUTIVE SUMMARY

Aplikasi Gudang adalah sistem manajemen inventaris untuk mengelola stok barang secara real-time. Sistem ini memungkinkan staff warehouse mencatat barang masuk dan keluar, admin mengelola master data barang, serta manager melakukan approval transaksi. Tujuannya adalah meningkatkan akurasi stok, mengurangi human error, dan memberikan visibility stok barang secara real-time.

**Key Benefits:**
- Real-time stok tracking (tidak perlu manual count)
- Audit trail lengkap (siapa input apa kapan)
- Approval workflow (manager kontrol sebelum stok update)
- Accurate financial reporting (harga historis per transaksi)

---

## 2. PRODUCT OVERVIEW

### 2.1 Apa itu Aplikasi Ini

Aplikasi web-based untuk mengelola:
- **Auth & User Management:** Login dan kontrol akses berdasarkan role
- **Master Data Barang:** Database semua barang yang dijual/disimpan
- **Stok Masuk:** Pencatatan barang dari supplier
- **Stok Keluar:** Pencatatan barang ke customer atau departemen lain

### 2.2 Target Users

| Role | Fungsi |
|---|---|
| Admin | Kelola master barang, kelola user, lihat semua transaksi |
| Manager | Approve stok masuk/keluar, lihat laporan, monitor stok |
| Warehouse Staff | Input transaksi masuk/keluar, lihat stok real-time |

### 2.3 Core Problem Solved

**Before:** Manual input stok, sering ada discrepancy, laporan harganya tidak akurat, tidak ada approval control
**After:** Otomatis update stok, data tercatat lengkap, harga per transaksi akurat, ada approval workflow

---

## 3. FEATURES & REQUIREMENTS

### 3.1 FITUR 1: AUTH & USER MANAGEMENT

#### Deskripsi
Sistem login dan manajemen user account. Setiap user punya role (admin/manager/warehouse_staff) yang menentukan akses mereka.

#### User Stories

**US1.1: User Login**
- As a user
- I want to login dengan email & password
- So that I can access sistem sesuai role saya

**Acceptance Criteria:**
- Login form ada field email & password
- Sistem validasi email & password terhadap database
- Kalau valid → redirect ke dashboard
- Kalau invalid → tampilkan error message "Email atau password salah"
- Password di-hash (bcrypt/argon2), bukan plain text

**US1.2: Admin Tambah User Baru**
- As an admin
- I want to tambah user baru ke sistem
- So that staff baru bisa login dan mulai bekerja

**Acceptance Criteria:**
- Ada halaman "User Management"
- Ada button "Tambah User Baru"
- Form: email, nama, role
- Validasi email unique (tidak boleh duplikat)
- Validasi email format valid
- Default status: active
- Bisa set password (temporary atau random generate)

**US1.3: Admin Edit/Delete User**
- As an admin
- I want to edit atau delete user
- So that saya bisa manage siapa aja yang punya akses

**Acceptance Criteria:**
- Ada halaman list semua user
- Bisa edit: nama, email, role, status
- Bisa delete user (dengan konfirmasi)
- Admin tidak boleh delete diri sendiri

**US1.4: User Profile & Change Password**
- As any user
- I want to lihat profile saya dan ubah password
- So that data pribadi saya selalu updated

**Acceptance Criteria:**
- Ada halaman profile (lihat data pribadi)
- Bisa ubah nama, password
- Password baru minimal 8 karakter
- Confirm password harus cocok sebelum save

#### Data Model

**users table:**
```
user_id (PK, auto increment)
email (UNIQUE, NOT NULL)
password (hashed, NOT NULL)
full_name (NOT NULL)
role (admin | manager | warehouse_staff, NOT NULL)
status (active | inactive, default: active)
created_at (NOT NULL)
updated_at
last_login
```

#### Role-Based Access Control (RBAC)

| Fitur | Admin | Manager | Staff |
|---|---|---|---|
| Login | ✓ | ✓ | ✓ |
| Manage User | ✓ | - | - |
| Edit Profile Sendiri | ✓ | ✓ | ✓ |
| Change Password | ✓ | ✓ | ✓ |
| View All Transaksi | ✓ | ✓ | Hanya milik sendiri |

---

### 3.2 FITUR 2: STOK MASUK

#### Deskripsi
Pencatatan barang yang masuk ke gudang dari supplier. Staff input, manager approve, sistem otomatis update stok.

#### User Stories

**US2.1: Staff Input Stok Masuk**
- As a warehouse staff
- I want to input barang masuk dari supplier
- So that stok barang update otomatis di sistem

**Acceptance Criteria:**
- Ada halaman "Stok Masuk" dengan button "Input Baru"
- Form: pilih barang (dropdown), supplier, jumlah, harga_beli_saat_transaksi, tanggal, keterangan
- Validasi: barang ada di master data, jumlah positif, harga positif
- Status default: "pending" (menunggu approval)
- Transaksi berhasil disimpan, tampilkan di list

**US2.2: Manager Approve Stok Masuk**
- As a manager
- I want to approve/reject stok masuk sebelum stok update
- So that ada control quality dan audit trail

**Acceptance Criteria:**
- Ada list transaksi dengan status "pending"
- Bisa lihat detail (barang, supplier, jumlah, harga)
- Ada button "Approve"
- Saat approve → status jadi "approved", otomatis tambah stok barang
- Field approved_by & approved_at tercatat
- Tidak bisa ubah transaksi setelah approve

**US2.3: Lihat History Stok Masuk**
- As a user
- I want to lihat history stok masuk dan search/filter
- So that mudah tracking dari mana barang masuk

**Acceptance Criteria:**
- Ada halaman list transaksi stok masuk
- Bisa search by supplier name
- Bisa filter by status (pending/approved)
- Bisa filter by tanggal range
- Bisa lihat detail transaksi

**US2.4: Delete Transaksi (Undo)**
- As a warehouse staff
- I want to delete transaksi yang belum di-approve
- So that bisa undo kalau salah input

**Acceptance Criteria:**
- Hanya bisa delete status "pending"
- Tidak bisa delete yang sudah "approved" (audit trail)
- Require konfirmasi sebelum delete

#### Data Model

**stok_masuk table:**
```
masuk_id (PK, auto increment)
barang_id (FK ke barang, NOT NULL)
supplier (string, NOT NULL) - nama supplier
jumlah (int, NOT NULL, > 0)
harga_beli_saat_transaksi (decimal, NOT NULL, > 0)
tanggal (date, NOT NULL)
keterangan (string, optional)
status (pending | approved, default: pending)
created_by (FK ke user, NOT NULL) - siapa input
approved_by (FK ke user, nullable) - siapa approve
created_at (NOT NULL)
updated_at (nullable)
```

#### Business Logic

- Saat input: validasi barang ada, jumlah positif, harga positif
- Saat approve: 
  - Validasi ulang stok
  - Update barang.stok += jumlah
  - Catat approved_by & approved_at
- Saat delete: hanya kalau status pending
- Harga tercatat per transaksi (untuk akurasi COGS)

---

### 3.3 FITUR 3: STOK KELUAR

#### Deskripsi
Pencatatan barang yang keluar dari gudang (dijual, transfer, disposal, retur). Staff input, manager approve, sistem otomatis update stok.

#### User Stories

**US3.1: Staff Input Stok Keluar**
- As a warehouse staff
- I want to input barang keluar (dijual/transfer/disposal)
- So that stok barang berkurang otomatis di sistem

**Acceptance Criteria:**
- Ada halaman "Stok Keluar" dengan button "Input Baru"
- Form: pilih barang, jumlah, harga_jual_saat_transaksi, tujuan, alasan (dropdown: dijual/transfer/disposal/retur), tanggal, keterangan
- Validasi: barang ada, jumlah positif, stok cukup
- Kalau stok tidak cukup → error "Stok tidak cukup"
- Status default: "pending"
- Transaksi berhasil disimpan, tampilkan di list

**US3.2: Manager Approve Stok Keluar**
- As a manager
- I want to approve stok keluar sebelum stok berkurang
- So that ada kontrol dan audit trail

**Acceptance Criteria:**
- Ada list transaksi dengan status "pending"
- Bisa lihat detail (barang, tujuan, jumlah, alasan, harga)
- Ada button "Approve"
- Saat approve → validasi ulang stok, update status jadi "completed", kurangi stok barang
- Catat approved_by & approved_at
- Tidak bisa ubah setelah approve

**US3.3: Lihat History Stok Keluar**
- As a user
- I want to lihat history & filter stok keluar
- So that mudah tracking barang kemana aja

**Acceptance Criteria:**
- Ada halaman list transaksi stok keluar
- Bisa filter by alasan (dijual/transfer/disposal)
- Bisa filter by status
- Bisa filter by tanggal range
- Bisa lihat detail transaksi

**US3.4: Delete Transaksi (Undo)**
- As a warehouse staff
- I want to delete transaksi yang belum approved
- So that bisa undo kalau salah input

**Acceptance Criteria:**
- Hanya bisa delete status "pending"
- Require konfirmasi

#### Data Model

**stok_keluar table:**
```
keluar_id (PK, auto increment)
barang_id (FK ke barang, NOT NULL)
jumlah (int, NOT NULL, > 0)
harga_jual_saat_transaksi (decimal, NOT NULL, > 0)
tujuan (string, NOT NULL) - customer/dept/supplier name
alasan (enum: dijual | transfer | disposal | retur, NOT NULL)
tanggal (date, NOT NULL)
keterangan (string, optional)
status (pending | completed, default: pending)
created_by (FK ke user, NOT NULL)
approved_by (FK ke user, nullable)
created_at (NOT NULL)
updated_at (nullable)
```

#### Business Logic

- Saat input: validasi barang ada, jumlah positif, stok >= jumlah (hard validation)
- Saat approve:
  - Validasi ulang stok (jaga-jaga ada transaksi lain yang approve duluan)
  - Update barang.stok -= jumlah
  - Catat approved_by & approved_at
- Saat delete: hanya kalau status pending
- Harga tercatat per transaksi (untuk akurasi profit)

---

### 3.4 FITUR 4: MASTER DATA BARANG

#### Deskripsi
Database semua barang yang dijual atau disimpan di gudang. Admin manage, semua user bisa lihat referensi stok real-time.

#### User Stories

**US4.1: Admin Tambah Barang Baru**
- As an admin
- I want to tambah barang baru ke database
- So that barang bisa di-track di sistem

**Acceptance Criteria:**
- Ada halaman "Master Data Barang" dengan button "Tambah Barang"
- Form: nama, SKU, kategori, harga_beli, harga_jual, deskripsi (optional)
- Validasi: nama & SKU harus unique, harga positif
- Kalau validation gagal → error message
- Barang berhasil ditambah dengan stok awal 0
- Muncul di list barang

**US4.2: Admin Edit Barang**
- As an admin
- I want to edit data barang (harga, nama, kategori)
- So that data selalu updated kalau ada perubahan

**Acceptance Criteria:**
- Ada button "Edit" di setiap barang
- Form pre-fill dengan data lama
- Bisa ubah: nama, SKU, kategori, harga_beli, harga_jual, deskripsi
- Validasi sama seperti tambah
- Save → data terupdate, field updated_at tercatat

**US4.3: Admin Delete Barang**
- As an admin
- I want to delete barang
- So that data tidak berguna bisa dihapus

**Acceptance Criteria:**
- Ada button "Delete"
- Require konfirmasi
- Tidak bisa delete kalau sudah ada transaksi masuk/keluar (untuk audit)
- Kalau tidak bisa delete → tampilkan pesan "Barang sudah ada transaksi, tidak bisa dihapus"

**US4.4: Lihat Daftar Barang & Stok Real-Time**
- As any user
- I want to lihat list semua barang dengan stok saat ini
- So that tahu apa aja barang yang ada dan stoknya berapa

**Acceptance Criteria:**
- Ada halaman list barang
- Tampilkan: barang_id, nama, SKU, kategori, harga_beli, harga_jual, stok_saat_ini
- Stok calculated real-time: sum(stok_masuk) - sum(stok_keluar) per barang
- Bisa search by nama atau SKU
- Bisa sort by nama, kategori, stok
- Read-only untuk manager & staff (tidak bisa edit)

**US4.5: Lihat Detail Barang**
- As any user
- I want to lihat detail barang termasuk history transaksi
- So that tahu lengkap info barang itu

**Acceptance Criteria:**
- Ada halaman detail barang
- Tampilkan: info barang lengkap + stok saat ini
- Tampilkan history (terakhir 10 transaksi masuk/keluar barang ini)
- Bisa lihat kapan barang ditambah, siapa yang input

#### Data Model

**barang table:**
```
barang_id (PK, auto increment)
nama_barang (string, UNIQUE, NOT NULL)
sku (string, UNIQUE, NOT NULL)
kategori (string, NOT NULL)
harga_beli (decimal, NOT NULL, > 0) - harga default dari supplier
harga_jual (decimal, NOT NULL, > 0) - harga default ke customer
deskripsi (text, optional)
created_at (NOT NULL)
updated_at (nullable)
```

#### Business Logic

- Stok real-time calculated: SELECT SUM(jumlah) FROM stok_masuk WHERE barang_id=X AND status='approved' - SELECT SUM(jumlah) FROM stok_keluar WHERE barang_id=X AND status='completed'
- Harga di master adalah default/reference, transaksi punya harga tersendiri
- Nama & SKU unique constraint
- Delete hanya boleh kalau tidak ada transaksi

---

## 4. USER FLOWS

### 4.1 Minimal User Journey

```
LOGIN
  ↓
DASHBOARD (Lihat ringkasan stok)
  ↓
INPUT STOK MASUK / STOK KELUAR
  ↓
MANAGER APPROVE
  ↓
STOK AUTO-UPDATE
  ↓
LIHAT MASTER DATA BARANG (REFERENCE)
```

### 4.2 Admin User Journey

```
LOGIN
  ↓
MANAGE USER (tambah/edit/delete)
  ↓
MANAGE MASTER DATA BARANG
  ↓
VIEW SEMUA TRANSAKSI
  ↓
APPROVE TRANSAKSI KALAU PERLU
```

### 4.3 Manager User Journey

```
LOGIN
  ↓
LIHAT PENDING TRANSAKSI
  ↓
APPROVE/REJECT TRANSAKSI
  ↓
LIHAT REPORT STOK & HISTORY
```

---

## 5. SCOPE: MINIMAL vs OPTIONAL

### 5.1 WAJIB (Minimal)

**Auth:**
- Login email & password
- Register user (by admin)
- List semua user
- Edit user
- Delete user
- Password hashing
- Role assignment (admin/manager/staff)

**Stok Masuk:**
- Input transaksi (barang, supplier, jumlah, harga)
- List transaksi
- Auto update stok
- Detail transaksi
- Delete (pending only)
- Validasi: barang ada, jumlah positif, harga positif

**Stok Keluar:**
- Input transaksi (barang, jumlah, tujuan, alasan, harga)
- List transaksi
- Auto update stok (kurang)
- Detail transaksi
- Delete (pending only)
- Validasi: barang ada, jumlah positif, stok cukup

**Master Data:**
- Tambah barang
- List barang dengan stok real-time
- Edit barang
- Delete barang
- Search/filter barang
- Validasi: SKU unique, nama unique

### 5.2 OPTIONAL (Bonus)

**Auth:**
- Forgot password / reset link
- Email verification
- User profile page
- Last login tracking
- Activity log
- Two-factor authentication

**Stok Masuk:**
- Approval workflow (staff input, manager approve)
- Auto-generate nomor referensi (IN-001, IN-002, dll)
- Upload receipt/foto
- Bulk input (excel upload)
- QC status

**Stok Keluar:**
- Approval workflow
- Auto-generate nomor referensi (OUT-001, OUT-002, dll)
- Multiple tipe keluar
- Bulk input
- Kategori penerima

**Master Data:**
- Upload foto barang
- Unit measurement (pcs, kg, liter, dll)
- Supplier master (separate table)
- Min stock alert
- Category hierarchy
- Barcode/QR scan
- Export excel

---

## 6. TECHNICAL REQUIREMENTS

### 6.1 Tech Stack (Recommendation)

**Frontend:**
- React atau Vue (responsive web)
- Tailwind CSS (styling)
- Axios (API client)

**Backend:**
- Node.js + Express, atau Python + Flask/Django, atau Golang
- PostgreSQL atau MySQL (relational DB)
- JWT untuk authentication
- Bcrypt untuk password hashing

**Deployment:**
- Docker (containerization)
- Linux server atau cloud (AWS, GCP, Azure, Heroku)

### 6.2 Non-Functional Requirements

| Requirement | Target |
|---|---|
| Uptime | 99% (selama jam kerja) |
| Response Time | < 2 detik untuk page load |
| Concurrent Users | 50 users simultan |
| Data Backup | Daily backup |
| Security | HTTPS, SQL injection prevention, XSS protection |
| Scalability | Bisa handle 10x user growth |

### 6.3 Database Design Principles

- Foreign key constraints (referential integrity)
- Indexes pada field yang sering di-query (barang_id, email, status)
- Audit fields (created_at, updated_at, created_by)
- Soft delete kalau perlu (is_deleted flag, bukan hard delete)

---

## 7. SUCCESS METRICS

| Metrik | Target | Cara Ukur |
|---|---|---|
| Stok Accuracy | 100% | Monthly reconciliation vs physical count |
| Input Speed | < 1 min per transaksi | User feedback |
| Approval TAT | < 1 jam | Monitor approval queue |
| User Adoption | 80%+ aktif | Activity log |
| Bug Density | < 1 bug / 100 LOC | QA testing |
| Uptime | 99% | Monitoring tool |

---

## 8. TIMELINE & DELIVERABLES

### Phase 1: Planning & Design (Week 1-2)
- ✓ PRD (ini)
- ✓ Database schema design
- UI/UX mockup
- API specification (OpenAPI)

### Phase 2: Development (Week 3-6)
- Backend API (CRUD semua fitur)
- Frontend (React/Vue)
- Integration testing

### Phase 3: Testing & QA (Week 7)
- UAT (User Acceptance Testing)
- Bug fixing
- Performance testing

### Phase 4: Deployment (Week 8)
- Production setup
- Data migration (kalau ada legacy system)
- Go-live & support

---

## 9. RISKS & MITIGATION

| Risk | Severity | Mitigation |
|---|---|---|
| Data corruption saat approve | High | Validasi double-check, transaction rollback |
| Slow performance dengan banyak data | Medium | Add indexes, pagination, caching |
| User forget password sering | Low | Reset password feature |
| Integration dengan sistem lain | Medium | API standardization, documentation |
| Concurrency issue (2 approval simultaneous) | Medium | Database locking, transaction isolation |

---

## 10. ASSUMPTIONS & CONSTRAINTS

### Assumptions
- Users punya internet connection yang stabil
- Users sudah familiar basic computer usage
- Approval workflow 1 level (staff -> manager, bukan multi-level)
- Barang tidak pernah di-transfer antar gudang (single warehouse scope)

### Constraints
- Budget: terbatas (scope minimal dulu, optional nanti)
- Timeline: 8 weeks
- Team: 1 backend dev, 1 frontend dev, 1 QA, 1 PM
- Infrastructure: shared hosting atau cloud VM

---

## 11. SUCCESS CRITERIA

Aplikasi dianggap sukses kalau:
1. Semua minimal functions berjalan sesuai spec
2. Dapat handle 50 concurrent users tanpa error
3. Stok accuracy 100% (semua transaksi tercatat dengan benar)
4. User bisa input transaksi dalam < 2 menit
5. UAT pass dengan max 5 critical bugs
6. Go-live tanpa data loss

---

## 12. APPROVAL & SIGN-OFF

| Role | Nama | Sign | Tanggal |
|---|---|---|---|
| Product Owner | [Nama] | | |
| Tech Lead | [Nama] | | |
| Project Manager | [Nama] | | |

---

**Document Version History:**
- v1.0 (Draft) - Januari 2024 - Inisial version dari dokumentasi fitur