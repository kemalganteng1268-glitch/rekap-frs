import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  EDIT_COOKIE_MAX_AGE,
  EDIT_COOKIE_NAME,
  createEditToken,
  verifyAccessCode,
  verifyEditToken,
} from "@/lib/access-code";

export const runtime = "nodejs";

/** GET -> apakah browser ini sudah punya sesi edit yang masih berlaku? */
export async function GET() {
  const store = await cookies();
  const verified = verifyEditToken(store.get(EDIT_COOKIE_NAME)?.value);
  return NextResponse.json({ verified });
}

/** POST { code } -> set cookie sesi edit kalau kode akses benar. */
export async function POST(request: Request) {
  let body: { code?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const result = verifyAccessCode(body?.code);

  if (!result.ok) {
    const error =
      result.reason === "empty-config"
        ? "Kode akses belum diatur di server (EDIT_ACCESS_CODE)"
        : "Kode akses salah";
    return NextResponse.json({ error }, { status: 401 });
  }

  const store = await cookies();
  store.set(EDIT_COOKIE_NAME, createEditToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: EDIT_COOKIE_MAX_AGE,
  });

  return NextResponse.json({ ok: true, expiresIn: EDIT_COOKIE_MAX_AGE });
}
