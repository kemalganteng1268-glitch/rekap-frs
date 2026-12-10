import ExcelJS from "exceljs";
import type { Student, Summary } from "@/lib/types";

const BORDER_COLOR = "FF3A4741";

const thin: ExcelJS.Border = { style: "thin", color: { argb: BORDER_COLOR } };
const cellBorder = {
  top: thin,
  left: thin,
  bottom: thin,
  right: thin,
};

/**
 * Kode kelas untuk label rekap TOTAL, mengikuti pola file asli:
 *   "3 (Tiga) REGULER A" -> "A"   -> "IF 2025-A"
 *   "7 (Tujuh) REGULER"  -> ""    -> "IF 2023"
 *   "3 (Tiga) Sore"      -> "K"   -> "IF 2025-K"
 */
export function kelasKode(kelas: string): string {
  const up = kelas.toUpperCase();
  if (up.includes("SORE")) return "K";
  const match = up.match(/REGULER\s*([A-Z])\b/);
  if (match) return match[1];
  const tokens = up.split(/[\s/-]+/).filter(Boolean);
  const last = tokens[tokens.length - 1];
  return last && /^[A-Z]$/.test(last) ? last : "";
}

export function kelasTotalLabel(tahun: string, kelas: string): string {
  const kode = kelasKode(kelas);
  return kode ? `IF ${tahun}-${kode}` : `IF ${tahun}`;
}

function sortStudents(list: Student[]): Student[] {
  return [...list].sort((a, b) => a.nim.localeCompare(b.nim));
}

function writeInfoRow(
  worksheet: ExcelJS.Worksheet,
  rowNumber: number,
  label: string,
  value: string
): void {
  worksheet.getCell(rowNumber, 1).value = label;
  worksheet.getCell(rowNumber, 3).value = value;
}

function writeBlock(
  worksheet: ExcelJS.Worksheet,
  startRow: number,
  kelas: string,
  students: Student[]
): number {
  const infoRows: Array<[string, string]> = [
    ["Program  Studi", ": Teknik Informatika"],
    ["Jenjang / Kelas ", ": DIV/Reguler "],
    ["Tahun Akademik", ": 2026/2027 Ganjil"],
    ["Semester ", `: ${kelas}`],
  ];
  infoRows.forEach(([label, value], index) => {
    writeInfoRow(worksheet, startRow + index, label, value);
  });

  let row = startRow + infoRows.length + 1; // satu baris kosong

  // Baris header (FRS menaungi kolom SUDAH + BELUM)
  worksheet.getCell(row, 1).value = "NO.";
  worksheet.getCell(row, 2).value = "NIM";
  worksheet.getCell(row, 3).value = "N A M A";
  worksheet.getCell(row, 4).value = "FRS";
  worksheet.mergeCells(row, 4, row, 5);
  worksheet.getCell(row, 6).value = "KET.";
  for (let c = 1; c <= 6; c++) {
    const cell = worksheet.getCell(row, c);
    cell.font = { bold: true };
    cell.border = cellBorder;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // Baris sub-header
  row += 1;
  const subHeaders = ["NO.", "NIM", "N A M A", "SUDAH", "BELUM", "KET."];
  subHeaders.forEach((value, index) => {
    const cell = worksheet.getCell(row, index + 1);
    cell.value = value;
    cell.font = { bold: true };
    cell.border = cellBorder;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });

  // Baris data mahasiswa
  let jumlahSudah = 0;
  const sorted = sortStudents(students);
  sorted.forEach((student, index) => {
    row += 1;
    const values: Array<string | number> = [
      index + 1,
      student.nim,
      student.nama,
      student.frs_sudah ? 1 : "",
      "",
      student.ket,
    ];
    values.forEach((value, columnIndex) => {
      const cell = worksheet.getCell(row, columnIndex + 1);
      cell.value = value;
      cell.border = cellBorder;
      if (columnIndex === 0 || columnIndex >= 3) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    });
    if (student.frs_sudah) jumlahSudah += 1;
  });

  // Baris jumlah
  row += 1;
  worksheet.getCell(row, 1).value = "Jumlah  Mhs ";
  worksheet.mergeCells(row, 1, row, 3);
  worksheet.getCell(row, 4).value = jumlahSudah;
  worksheet.mergeCells(row, 4, row, 5);
  worksheet.getCell(row, 6).value = "";
  for (let c = 1; c <= 6; c++) {
    const cell = worksheet.getCell(row, c);
    cell.font = { bold: true };
    cell.border = cellBorder;
    if (c >= 4) cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  return row + 2; // satu baris kosong pemisah blok
}

function writeTotalSheet(workbook: ExcelJS.Workbook, summary: Summary): void {
  const worksheet = workbook.addWorksheet("TOTAL");
  worksheet.columns = [
    { width: 5 },
    { width: 18 },
    { width: 15 },
    { width: 17 },
    { width: 16 },
    { width: 14 },
  ];

  [4, 5].forEach((rowNumber) => {
    worksheet.getCell(rowNumber, 2).value = "TEKNIK INFORMATIKA ";
    worksheet.mergeCells(rowNumber, 2, rowNumber, 6);
    worksheet.getCell(rowNumber, 2).font = { bold: true, size: 12 };
    worksheet.getCell(rowNumber, 2).alignment = { horizontal: "center" };
  });

  const headerRow = 7;
  const headers = [
    "NO",
    "KELAS ",
    "JUMLAH SISWA ",
    "JUMLAH ISI FRS",
    "PERSENTASE",
  ];
  headers.forEach((value, index) => {
    const cell = worksheet.getCell(headerRow, index + 2);
    cell.value = value;
    cell.font = { bold: true };
    cell.border = cellBorder;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });

  let row = headerRow;
  // Urutkan berdasar kode kelas (A..K), bukan nama kelas — supaya kelas SORE
  // tetap di urutan "K" setelah A/B/C, persis seperti file rekap asli.
  const orderedRows = [...summary.rows].sort(
    (a, b) =>
      a.tahun_angkatan.localeCompare(b.tahun_angkatan) ||
      kelasKode(a.kelas).localeCompare(kelasKode(b.kelas))
  );
  orderedRows.forEach((data, index) => {
    row += 1;
    const values: Array<string | number> = [
      index + 1,
      kelasTotalLabel(data.tahun_angkatan, data.kelas),
      data.jumlah,
      data.sudah,
      data.jumlah > 0 ? data.sudah / data.jumlah : 0,
    ];
    values.forEach((value, columnIndex) => {
      const cell = worksheet.getCell(row, columnIndex + 2);
      cell.value = value;
      cell.border = cellBorder;
      cell.alignment =
        columnIndex === 1
          ? { horizontal: "left", vertical: "middle" }
          : { horizontal: "center", vertical: "middle" };
      if (columnIndex === 4) cell.numFmt = "0.00%";
    });
  });

  // Baris TOTAL
  row += 1;
  const totalValues: Array<string | number> = [
    "TOTAL",
    "TOTAL",
    summary.total.jumlah,
    summary.total.sudah,
    summary.total.jumlah > 0 ? summary.total.sudah / summary.total.jumlah : 0,
  ];
  totalValues.forEach((value, columnIndex) => {
    const cell = worksheet.getCell(row, columnIndex + 2);
    cell.value = value;
    cell.font = { bold: true };
    cell.border = cellBorder;
    cell.alignment =
      columnIndex === 1
        ? { horizontal: "left", vertical: "middle" }
        : { horizontal: "center", vertical: "middle" };
    if (columnIndex === 4) cell.numFmt = "0.00%";
  });

  row += 2;
  worksheet.getCell(row, 5).value = "Yang belum :";
  worksheet.getCell(row, 6).value = summary.total.belum;
  worksheet.getCell(row, 5).font = { bold: true };
  worksheet.getCell(row, 6).alignment = { horizontal: "center" };
}

/** Generate workbook rekap FRS dari data mahasiswa + rekap per kelas. */
export async function buildExportWorkbook(
  students: Student[],
  summary: Summary
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Aplikasi Rekap FRS";
  workbook.created = new Date();

  const byTahun = new Map<string, Map<string, Student[]>>();
  for (const student of students) {
    const perKelas = byTahun.get(student.tahun_angkatan) ?? new Map<string, Student[]>();
    const list = perKelas.get(student.kelas) ?? [];
    list.push(student);
    perKelas.set(student.kelas, list);
    byTahun.set(student.tahun_angkatan, perKelas);
  }

  const tahunList = Array.from(byTahun.keys()).sort((a, b) => a.localeCompare(b));

  for (const tahun of tahunList) {
    const worksheet = workbook.addWorksheet(tahun);
    worksheet.columns = [
      { width: 6 },
      { width: 17 },
      { width: 34 },
      { width: 9 },
      { width: 9 },
      { width: 11 },
    ];

    worksheet.getCell(1, 1).value = "DAFTAR REKAPITULASI FRS MAHASISWA";
    worksheet.mergeCells(1, 1, 1, 6);
    worksheet.getCell(1, 1).font = { bold: true, size: 12 };
    worksheet.getCell(1, 1).alignment = { horizontal: "center" };

    const perKelas = byTahun.get(tahun) as Map<string, Student[]>;
    const kelasList = Array.from(perKelas.keys()).sort((a, b) =>
      a.localeCompare(b, "id", { sensitivity: "base" })
    );

    let row = 3;
    for (const kelas of kelasList) {
      row = writeBlock(worksheet, row, kelas, perKelas.get(kelas) as Student[]);
    }
  }

  writeTotalSheet(workbook, summary);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

export function exportFilename(date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  return `Rekap_FRS_${iso}.xlsx`;
}
