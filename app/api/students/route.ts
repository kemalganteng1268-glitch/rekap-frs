import { NextResponse } from "next/server";
import { hasEditAccess } from "@/lib/access-code";
import { addStudent, getBackend, listStudents } from "@/lib/db";
import { isValidNim, normalizeNim, parseTahunFromNim } from "@/lib/nim";

export const runtime = "nodejs";

/**
 * GET  ?q=&tahun=&kelas=&limit= -> daftar mahasiswa (bisa dicari).
 * POST { nim, nama, kelas, frs_sudah?, ket? } -> tambah mahasiswa baru.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const tahun = searchParams.get("tahun") ?? undefined;
  const kelas = searchParams.get("kelas") ?? undefined;
  const limitParam = searchParams.get("limit");
  const limit = limitParam ? Number(limitParam) : undefined;

  try {
    const students = await listStudents({
      q,
      tahun,
      kelas,
      limit: limit && Number.isFinite(limit) ? limit : undefined,
    });
    return NextResponse.json({
      students,
      count: students.length,
      backend: getBackend(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membaca data" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!(await hasEditAccess())) {
    return NextResponse.json(
      { status: "unauthorized", error: "Kode akses belum divalidasi" },
      { status: 401 }
    );
  }

  let body: {
    nim?: unknown;
    nama?: unknown;
    kelas?: unknown;
    frs_sudah?: unknown;
    ket?: unknown;
  } | null = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const nim = normalizeNim(String(body?.nim ?? ""));
  const nama = String(body?.nama ?? "").trim();
  const kelas = String(body?.kelas ?? "").trim();
  const frsSudah = body?.frs_sudah === true || body?.frs_sudah === "true";
  const ketRaw = String(body?.ket ?? "").trim().toUpperCase();
  const ket = ketRaw === "KIP" ? "KIP" : "REG";

  if (!isValidNim(nim)) {
    return NextResponse.json(
      { status: "invalid", error: "Format NIM tidak valid" },
      { status: 400 }
    );
  }

  const tahun = parseTahunFromNim(nim);
  if (!tahun) {
    return NextResponse.json(
      { status: "invalid", error: "Format NIM tidak valid" },
      { status: 400 }
    );
  }
  if (!nama) {
    return NextResponse.json(
      { status: "invalid", error: "Nama wajib diisi" },
      { status: 400 }
    );
  }
  if (!kelas) {
    return NextResponse.json(
      { status: "invalid", error: "Kelas wajib dipilih" },
      { status: 400 }
    );
  }

  try {
    const result = await addStudent({
      nim,
      nama,
      tahun_angkatan: tahun,
      kelas,
      frs_sudah: frsSudah,
      ket,
    });

    if (result.status === "duplicate") {
      return NextResponse.json(
        {
          status: "duplicate",
          error: `NIM ini sudah terdaftar di kelas ${result.existing.kelas}`,
          existing: result.existing,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ status: "created", student: result.student }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Gagal menyimpan" },
      { status: 500 }
    );
  }
}
