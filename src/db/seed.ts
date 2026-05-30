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
