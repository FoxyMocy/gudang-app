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

/** Interface untuk tabel kategori */
export interface Kategori {
  kategori_id: number;
  nama_kategori: string;
  created_at: string;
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
  const run = db.transaction(() => {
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

    // Tabel kategori: master data kategori barang
    db.exec(`
      CREATE TABLE IF NOT EXISTS kategori (
        kategori_id   INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_kategori TEXT    UNIQUE NOT NULL,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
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
        barang_id                  INTEGER NOT NULL REFERENCES barang(barang_id) ON DELETE RESTRICT,
        supplier                   TEXT    NOT NULL,
        jumlah                     INTEGER NOT NULL CHECK(jumlah > 0),
        harga_beli_saat_transaksi  REAL    NOT NULL CHECK(harga_beli_saat_transaksi > 0),
        tanggal                    TEXT    NOT NULL CHECK(tanggal GLOB '????-??-??'),
        keterangan                 TEXT,
        created_by                 INTEGER NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
        created_at                 TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);

    // Tabel stok_keluar: semua transaksi barang keluar dari gudang
    db.exec(`
      CREATE TABLE IF NOT EXISTS stok_keluar (
        keluar_id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        barang_id                  INTEGER NOT NULL REFERENCES barang(barang_id) ON DELETE RESTRICT,
        jumlah                     INTEGER NOT NULL CHECK(jumlah > 0),
        harga_jual_saat_transaksi  REAL    NOT NULL CHECK(harga_jual_saat_transaksi > 0),
        tujuan                     TEXT    NOT NULL,
        alasan                     TEXT    NOT NULL CHECK(alasan IN ('dijual', 'transfer', 'disposal', 'retur')),
        tanggal                    TEXT    NOT NULL CHECK(tanggal GLOB '????-??-??'),
        keterangan                 TEXT,
        created_by                 INTEGER NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
        created_at                 TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);
  });
  run();
  console.log("✅ Database tables ready");
}
