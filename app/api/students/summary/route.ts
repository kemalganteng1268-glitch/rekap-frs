import { NextResponse } from "next/server";
import { getBackend, getSummary } from "@/lib/db";

export const runtime = "nodejs";

/** GET rekap TOTAL per kelas — dihitung real-time dari data mahasiswa. */
export async function GET() {
  try {
    const summary = await getSummary();
    return NextResponse.json({ ...summary, backend: getBackend() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal menghitung rekap" },
      { status: 500 }
    );
  }
}
