import { getSummary, listStudents } from "@/lib/db";
import { buildExportWorkbook, exportFilename } from "@/lib/excel-export";

export const runtime = "nodejs";

/** GET -> generate & download file .xlsx rekap FRS. */
export async function GET() {
  try {
    const students = await listStudents({});
    const summary = await getSummary();
    const buffer = await buildExportWorkbook(students, summary);
    const filename = exportFilename();

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal membuat file Excel",
      },
      { status: 500 }
    );
  }
}
