import ExcelJS from "exceljs";
import { NIM_PATTERN, parseTahunFromNim } from "@/lib/nim";
import type { SkippedRow, StudentInput } from "@/lib/types";

/** Sheet hasil rekap/catatan lain — bukan sumber data mahasiswa. */
const NON_DATA_SHEETS = new Set([
  "total",
  "if-mengulang",
  "data yang belum kumpul frs",
]);

const MAX_SCAN_COLS = 12;

export type ParseResult = {
  rows: StudentInput[];
  skipped: SkippedRow[];
  sheetsProcessed: string[];
  sheetsIgnored: string[];
};

/** Ubah nilai sel exceljs apa pun menjadi string polos. */
function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if ("richText" in value && value.richText) {
      return value.richText.map((t) => t.text).join("");
    }
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("result" in value && value.result !== undefined && value.result !== null) {
      return String(value.result);
    }
    if (value instanceof Date) return value.toISOString();
    return "";
  }
  return String(value);
}

function isTruthyFrs(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === "1" || v === "true" || v === "ya" || v === "y" || v === "sudah";
}

function normalizeKet(value: string): string {
  const v = value.trim().toUpperCase();
  if (!v) return "REG";
  if (v.includes("KIP")) return "KIP";
  if (v.includes("REG")) return "REG";
  return v;
}

/**
 * Parse file rekap FRS berblok (satu blok per kelas di dalam satu sheet).
 *
 * Detektif blok:
 *  - baris dengan kolom pertama "Semester" -> nama kelas blok (nilai di kolom
 *    setelahnya, prefix ":" dibuang)
 *  - baris header "NO." + "NIM" -> data mahasiswa dimulai sesudahnya
 *  - baris valid = kolom NIM match pola D1 + 8 digit; berhenti saat tidak lagi
 *    match (artinya blok sudah berakhir / masuk bagian lain)
 */
export async function parseRekapWorkbook(
  buffer: Buffer | ArrayBuffer
): Promise<ParseResult> {
  const workbook = new ExcelJS.Workbook();
  // tipe `Buffer` di index.d.ts exceljs adalah ArrayBuffer (bukan Node Buffer)
  const arrayBuffer = ArrayBuffer.isView(buffer)
    ? buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    : buffer;
  await workbook.xlsx.load(arrayBuffer as ArrayBuffer);

  const rows: StudentInput[] = [];
  const skipped: SkippedRow[] = [];
  const sheetsProcessed: string[] = [];
  const sheetsIgnored: string[] = [];
  const seenNims = new Set<string>();

  for (const worksheet of workbook.worksheets) {
    const sheetName = worksheet.name.trim();
    if (NON_DATA_SHEETS.has(sheetName.toLowerCase())) {
      sheetsIgnored.push(sheetName);
      continue;
    }
    sheetsProcessed.push(sheetName);

    let kelas = "";
    let headerRow = 0;
    let collecting = false;

    for (let r = 1; r <= worksheet.rowCount; r++) {
      const row = worksheet.getRow(r);
      const cells: string[] = [];
      for (let c = 1; c <= MAX_SCAN_COLS; c++) {
        cells.push(cellText(row.getCell(c).value).trim());
      }

      const first = cells[0];

      // Awal blok baru: baris "Semester" + label kelas di kolom sebelahnya.
      if (/^semester\s*:?\s*$/i.test(first)) {
        let label = "";
        for (let c = 1; c < MAX_SCAN_COLS; c++) {
          if (cells[c]) {
            label = cells[c];
            break;
          }
        }
        kelas = label.replace(/^:\s*/, "").trim() || "Tanpa Nama Kelas";
        collecting = false;
        headerRow = 0;
        continue;
      }

      // Header tabel (ada baris sub-header SUDAH/BELUM tepat sesudahnya).
      if (first === "NO." && cells[1] === "NIM") {
        if (!headerRow) headerRow = r;
        collecting = false;
        continue;
      }

      const nimRaw = cells[1];

      if (headerRow && NIM_PATTERN.test(nimRaw)) {
        collecting = true;
        const tahun = parseTahunFromNim(nimRaw);
        const nama = cells[2];

        if (!tahun) {
          skipped.push({
            sheet: sheetName,
            row: r,
            value: nimRaw,
            reason: "Format NIM tidak valid",
          });
          continue;
        }
        if (!nama) {
          skipped.push({
            sheet: sheetName,
            row: r,
            value: nimRaw,
            reason: "Nama kosong",
          });
          continue;
        }
        if (seenNims.has(nimRaw)) {
          skipped.push({
            sheet: sheetName,
            row: r,
            value: nimRaw,
            reason: "NIM duplikat di dalam file (baris diabaikan)",
          });
          continue;
        }

        seenNims.add(nimRaw);
        rows.push({
          nim: nimRaw,
          nama,
          tahun_angkatan: tahun,
          kelas: kelas || "Tanpa Nama Kelas",
          frs_sudah: isTruthyFrs(cells[3]),
          ket: normalizeKet(cells[5]),
        });
        continue;
      }

      if (collecting) {
        // Blok berakhir: baris "Jumlah Mhs" / baris lain di luar tabel.
        collecting = false;
        headerRow = 0;
        if (nimRaw) {
          skipped.push({
            sheet: sheetName,
            row: r,
            value: nimRaw,
            reason: /^jumlah\b/i.test(nimRaw)
              ? "Baris ringkasan jumlah, bukan data mahasiswa"
              : "Baris setelah blok tidak match pola NIM",
          });
        }
        continue;
      }

      if (headerRow && nimRaw) {
        skipped.push({
          sheet: sheetName,
          row: r,
          value: nimRaw,
          reason: "Isi kolom NIM tidak match pola NIM",
        });
        headerRow = 0;
      }
    }
  }

  return { rows, skipped, sheetsProcessed, sheetsIgnored };
}
