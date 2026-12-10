import { NextResponse } from "next/server";
import { hasEditAccess } from "@/lib/access-code";
import { markFrs } from "@/lib/db";
import { isValidNim, normalizeNim } from "@/lib/nim";

export const runtime = "nodejs";

/**
 * POST { nim } -> tandai mahasiswa sudah mengisi FRS.
 * Kelas mahasiswa TIDAK diubah lewat aksi ini.
 */
export async function POST(request: Request) {
  if (!(await hasEditAccess())) {
    return NextResponse.json(
      { status: "unauthorized", error: "Kode akses belum divalidasi" },
      { status: 401 }
    );
  }

  let body: { nim?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const nim = normalizeNim(String(body?.nim ?? ""));
  if (!isValidNim(nim)) {
    return NextResponse.json(
      { status: "invalid", error: "Format NIM tidak valid" },
      { status: 400 }
    );
  }

  try {
    const result = await markFrs(nim);
    if (result.status === "not_found") {
      return NextResponse.json(
        { status: "not_found", error: "Data FRS tidak ada" },
        { status: 404 }
      );
    }
    return NextResponse.json({ status: "ok", student: result.student });
  } catch (error) {
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Gagal memproses" },
      { status: 500 }
    );
  }
}
