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
