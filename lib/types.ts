export type Student = {
  id: string;
  nim: string;
  nama: string;
  tahun_angkatan: string;
  kelas: string;
  frs_sudah: boolean;
  ket: string;
  created_at: string;
  updated_at: string;
};

export type StudentInput = {
  nim: string;
  nama: string;
  tahun_angkatan: string;
  kelas: string;
  frs_sudah: boolean;
  ket: string;
};

export type StudentFilter = {
  q?: string;
  tahun?: string;
  kelas?: string;
  limit?: number;
};

export type SummaryRow = {
  tahun_angkatan: string;
  kelas: string;
  jumlah: number;
  sudah: number;
  persentase: number;
};

export type SummaryTotal = {
  jumlah: number;
  sudah: number;
  belum: number;
  persentase: number;
};

export type Summary = {
  rows: SummaryRow[];
  total: SummaryTotal;
};

export type ClassOption = {
  tahun_angkatan: string;
  kelas: string;
};

export type AddStudentResult =
  | { status: "created"; student: Student }
  | { status: "duplicate"; existing: Student };

export type MarkFrsResult =
  | { status: "ok"; student: Student }
  | { status: "not_found" };

export type DeleteStudentResult =
  | { status: "deleted"; student: Student }
  | { status: "not_found" };

export type SkippedRow = {
  sheet: string;
  row: number;
  value: string;
  reason: string;
};

export type ImportReport = {
  processed: number;
  inserted: number;
  updated: number;
  skipped: SkippedRow[];
};
