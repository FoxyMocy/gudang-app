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
import { handleListBarang, handleDetailBarang, handleCreateBarang, handleUpdateBarang, handleDeleteBarang } from "./api/barang";
import { handleListStokMasuk, handleCreateStokMasuk, handleDeleteStokMasuk } from "./api/stok-masuk";
import { handleListStokKeluar, handleCreateStokKeluar, handleDeleteStokKeluar } from "./api/stok-keluar";
import { handleDashboard } from "./api/dashboard";
import { handleListKategori, handleCreateKategori, handleUpdateKategori, handleDeleteKategori } from "./api/kategori";

// Inisialisasi database saat server pertama start
createTables();
await seedDatabase();

const server = serve({
  port: 3082,
  routes: {
    // ─── Dashboard ──────────────────────────────────────────
    "/api/dashboard": {
      GET: handleDashboard,
    },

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

    // ─── Master Data Barang ────────────────────────────────
    "/api/barang": {
      GET: handleListBarang,    // list barang + stok real-time
      POST: handleCreateBarang, // tambah barang baru (admin)
    },
    "/api/barang/:id": {
      GET: handleDetailBarang,  // detail barang + transaksi terakhir
      PUT: handleUpdateBarang,  // edit barang (admin)
      DELETE: handleDeleteBarang, // hapus barang (admin)
    },

    // ─── Stok Masuk ────────────────────────────────────────
    "/api/stok-masuk": {
      GET: handleListStokMasuk,    // list transaksi + filter
      POST: handleCreateStokMasuk, // input barang masuk
    },
    "/api/stok-masuk/:id": {
      DELETE: handleDeleteStokMasuk, // hapus transaksi (admin)
    },

    // ─── Master Kategori ───────────────────────────────────
    "/api/kategori": {
      GET: handleListKategori,    // list semua kategori
      POST: handleCreateKategori, // buat kategori baru (admin)
    },
    "/api/kategori/:id": {
      PUT: handleUpdateKategori,    // edit kategori (admin)
      DELETE: handleDeleteKategori, // hapus kategori (admin)
    },

    // ─── Stok Keluar ───────────────────────────────────────
    "/api/stok-keluar": {
      GET: handleListStokKeluar,    // list transaksi + filter
      POST: handleCreateStokKeluar, // input barang keluar
    },
    "/api/stok-keluar/:id": {
      DELETE: handleDeleteStokKeluar, // hapus transaksi (admin)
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
