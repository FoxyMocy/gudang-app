/**
 * jwt.ts - Helper untuk JSON Web Token
 *
 * JWT digunakan untuk autentikasi stateless:
 * - Server sign token saat login
 * - Client kirim token di header setiap request
 * - Server verifikasi token tanpa perlu cek database
 */
import { SignJWT, jwtVerify } from "jose";

// Secret key untuk sign/verify token
// Fallback hanya untuk development — di production set JWT_SECRET env variable
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "gudang-app-dev-secret-key-2024"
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

  // Runtime validation — pastikan payload punya semua field yang dibutuhkan
  const p = payload as Record<string, unknown>;
  if (
    typeof p.user_id !== "number" ||
    typeof p.email !== "string" ||
    typeof p.role !== "string" ||
    typeof p.full_name !== "string"
  ) {
    throw new Error("Token payload tidak valid");
  }

  return p as unknown as JWTPayload;
}
