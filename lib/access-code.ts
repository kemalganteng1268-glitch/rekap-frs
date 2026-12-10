import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

/** Nama cookie penanda browser yang sudah memasukkan kode akses. */
export const EDIT_COOKIE_NAME = "frs_edit_session";

/** Masa berlaku sesi edit: 12 jam. */
export const EDIT_COOKIE_MAX_AGE = 60 * 60 * 12;

function getSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.trim().length > 0) return configured;
  // Fallback lokal (hanya dipakai saat SESSION_SECRET belum di-set di .env).
  return `local-dev-session-secret::${process.env.EDIT_ACCESS_CODE ?? ""}`;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

/** Buat token sesi edit: `<exp-ms>.<hmac>`. */
export function createEditToken(): string {
  const exp = String(Date.now() + EDIT_COOKIE_MAX_AGE * 1000);
  return `${exp}.${sign(exp)}`;
}

export function verifyEditToken(
  token: string | null | undefined
): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = sign(payload);
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  if (!timingSafeEqual(a, b)) return false;

  const exp = Number(payload);
  if (!Number.isFinite(exp)) return false;
  return exp > Date.now();
}

export type VerifyCodeResult =
  | { ok: true }
  | { ok: false; reason: "empty-config" | "mismatch" };

/** Bandingkan input user dengan env `EDIT_ACCESS_CODE` (timing-safe). */
export function verifyAccessCode(input: unknown): VerifyCodeResult {
  const expected = process.env.EDIT_ACCESS_CODE;
  if (!expected || expected.trim().length === 0) {
    return { ok: false, reason: "empty-config" };
  }
  if (typeof input !== "string" || input.length === 0) {
    return { ok: false, reason: "mismatch" };
  }
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "mismatch" };
}

/** Cek di server apakah sesi browser ini berhak melakukan aksi tulis. */
export async function hasEditAccess(): Promise<boolean> {
  const store = await cookies();
  return verifyEditToken(store.get(EDIT_COOKIE_NAME)?.value);
}
