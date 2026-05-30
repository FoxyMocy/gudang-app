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
