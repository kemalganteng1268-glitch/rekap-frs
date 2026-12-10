import { NextResponse } from "next/server";
import { hasEditAccess } from "@/lib/access-code";
import { deleteStudent } from "@/lib/db";
import { isValidNim, normalizeNim } from "@/lib/nim";

export const runtime = "nodejs";

/**
 * DELETE /api/students/:nim -> hapus satu data mahasiswa berdasarkan NIM.
 * Aksi tulis: wajib sesi kode akses (EDIT_ACCESS_CODE).
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ nim: string }> }
) {
  if (!(await hasEditAccess())) {
    return NextResponse.json(
      { status: "unauthorized", error: "Kode akses belum divalidasi" },
      { status: 401 }
    );
  }

  const { nim: rawNim } = await params;
  const nim = normalizeNim(decodeURIComponent(rawNim));
  if (!isValidNim(nim)) {
    return NextResponse.json(
      { status: "invalid", error: "Format NIM tidak valid" },
      { status: 400 }
    );
  }

  try {
    const result = await deleteStudent(nim);
    if (result.status === "not_found") {
      return NextResponse.json(
        { status: "not_found", error: "Data mahasiswa tidak ada" },
        { status: 404 }
      );
    }
    return NextResponse.json({ status: "deleted", student: result.student });
  } catch (error) {
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Gagal menghapus" },
      { status: 500 }
    );
  }
}
