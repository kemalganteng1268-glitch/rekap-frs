import { NextResponse } from "next/server";
import { hasEditAccess } from "@/lib/access-code";
import { upsertMany } from "@/lib/db";
import { parseRekapWorkbook } from "@/lib/excel-import";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST (multipart/form-data, field "file") -> parse file rekap FRS lama
 * lalu insert/update ke database (upsert berdasarkan NIM).
 */
export async function POST(request: Request) {
  if (!(await hasEditAccess())) {
    return NextResponse.json(
      { status: "unauthorized", error: "Kode akses belum divalidasi" },
      { status: 401 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { status: "invalid", error: "Permintaan harus multipart/form-data" },
      { status: 400 }
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { status: "invalid", error: "File Excel tidak ditemukan" },
      { status: 400 }
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseRekapWorkbook(buffer);

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        {
          status: "empty",
          error: "Tidak ada data mahasiswa yang terbaca dari file ini",
          processed: 0,
          inserted: 0,
          updated: 0,
          skipped: parsed.skipped,
          sheetsProcessed: parsed.sheetsProcessed,
          sheetsIgnored: parsed.sheetsIgnored,
        },
        { status: 422 }
      );
    }

    const { inserted, updated } = await upsertMany(parsed.rows);

    return NextResponse.json({
      status: "ok",
      processed: parsed.rows.length,
      inserted,
      updated,
      skipped: parsed.skipped,
      sheetsProcessed: parsed.sheetsProcessed,
      sheetsIgnored: parsed.sheetsIgnored,
      fileName: file.name,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Gagal membaca file Excel",
      },
      { status: 500 }
    );
  }
}
