import { NextResponse } from "next/server";
import { getClasses } from "@/lib/db";

export const runtime = "nodejs";

/**
 * GET ?tahun=2024 -> daftar kelas unik untuk tahun angkatan tsb.
 * Tanpa parameter -> seluruh pasangan (tahun, kelas) yang ada di database.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tahun = searchParams.get("tahun") ?? undefined;

  try {
    const classes = await getClasses(tahun);
    return NextResponse.json({ classes });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membaca daftar kelas" },
      { status: 500 }
    );
  }
}
