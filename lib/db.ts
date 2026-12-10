import { randomUUID } from "crypto";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import type {
  AddStudentResult,
  ClassOption,
  DeleteStudentResult,
  MarkFrsResult,
  Student,
  StudentFilter,
  StudentInput,
  Summary,
  SummaryRow,
} from "@/lib/types";

export type Backend = "supabase" | "local";

const STUDENTS_TABLE = "students";
const SELECT_COLUMNS =
  "id, nim, nama, tahun_angkatan, kelas, frs_sudah, ket, created_at, updated_at";

export function getBackend(): Backend {
  return isSupabaseConfigured() ? "supabase" : "local";
}

/* ------------------------------------------------------------------ */
/* Mode lokal (in-memory) — dipakai saat kunci Supabase belum diisi.   */
/* Data hilang saat proses server berhenti; dipindahkan ke Supabase    */
/* begitu env vars diisi.                                              */
/* ------------------------------------------------------------------ */

type MemoryState = { students: Map<string, Student> };
type GlobalWithMemory = typeof globalThis & { __frsMemory?: MemoryState };

function memoryState(): MemoryState {
  const g = globalThis as GlobalWithMemory;
  if (!g.__frsMemory) g.__frsMemory = { students: new Map() };
  return g.__frsMemory;
}

function now(): string {
  return new Date().toISOString();
}

function sortStudents(list: Student[]): Student[] {
  return list.sort(
    (a, b) =>
      a.tahun_angkatan.localeCompare(b.tahun_angkatan) ||
      a.kelas.localeCompare(b.kelas, "id", { sensitivity: "base" }) ||
      a.nim.localeCompare(b.nim)
  );
}

function matchesFilter(student: Student, filter: StudentFilter): boolean {
  if (filter.tahun && student.tahun_angkatan !== filter.tahun) return false;
  if (filter.kelas && student.kelas !== filter.kelas) return false;
  const q = filter.q?.trim().toLowerCase();
  if (q) {
    const inNim = student.nim.toLowerCase().includes(q);
    const inNama = student.nama.toLowerCase().includes(q);
    if (!inNim && !inNama) return false;
  }
  return true;
}

function aggregate(students: Student[]): Summary {
  const groups = new Map<string, SummaryRow>();

  for (const s of students) {
    const key = `${s.tahun_angkatan}||${s.kelas}`;
    const row = groups.get(key) ?? {
      tahun_angkatan: s.tahun_angkatan,
      kelas: s.kelas,
      jumlah: 0,
      sudah: 0,
      persentase: 0,
    };
    row.jumlah += 1;
    if (s.frs_sudah) row.sudah += 1;
    groups.set(key, row);
  }

  const rows = Array.from(groups.values()).map((row) => ({
    ...row,
    persentase: row.jumlah > 0 ? row.sudah / row.jumlah : 0,
  }));

  rows.sort(
    (a, b) =>
      a.tahun_angkatan.localeCompare(b.tahun_angkatan) ||
      a.kelas.localeCompare(b.kelas, "id", { sensitivity: "base" })
  );

  const jumlah = rows.reduce((sum, r) => sum + r.jumlah, 0);
  const sudah = rows.reduce((sum, r) => sum + r.sudah, 0);

  return {
    rows,
    total: {
      jumlah,
      sudah,
      belum: jumlah - sudah,
      persentase: jumlah > 0 ? sudah / jumlah : 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Supabase                                                            */
/* ------------------------------------------------------------------ */

function supabaseError(context: string, error: { message: string } | null): Error {
  return new Error(`${context}: ${error?.message ?? "unknown error"}`);
}

function rowsToStudents(rows: unknown[] | null): Student[] {
  return (rows ?? []) as Student[];
}

async function supabaseListStudents(filter: StudentFilter): Promise<Student[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  let query = supabase
    .from(STUDENTS_TABLE)
    .select(SELECT_COLUMNS)
    .order("tahun_angkatan", { ascending: true })
    .order("kelas", { ascending: true })
    .order("nim", { ascending: true });

  if (filter.tahun) query = query.eq("tahun_angkatan", filter.tahun);
  if (filter.kelas) query = query.eq("kelas", filter.kelas);
  if (filter.q?.trim()) {
    const q = filter.q.trim().replace(/[%_,()]/g, "");
    query = query.or(`nim.ilike.%${q}%,nama.ilike.%${q}%`);
  }
  if (filter.limit) query = query.limit(filter.limit);

  const { data, error } = await query;
  if (error) throw supabaseError("Gagal membaca data mahasiswa", error);
  return sortStudents(rowsToStudents(data));
}

async function supabaseSummary(): Promise<Summary> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  // Rekap dihitung langsung oleh database (GROUP BY tahun_angkatan, kelas)
  // lewat function `frs_summary` (lihat supabase/schema.sql).
  const { data, error } = await supabase.rpc("frs_summary");
  if (!error && Array.isArray(data) && data.length > 0) {
    const rows = (data as Array<{
      tahun_angkatan: string;
      kelas: string;
      jumlah: number;
      sudah: number;
    }>).map((row) => ({
      tahun_angkatan: String(row.tahun_angkatan),
      kelas: String(row.kelas),
      jumlah: Number(row.jumlah),
      sudah: Number(row.sudah),
      persentase: Number(row.jumlah) > 0 ? Number(row.sudah) / Number(row.jumlah) : 0,
    }));
    const jumlah = rows.reduce((sum, r) => sum + r.jumlah, 0);
    const sudah = rows.reduce((sum, r) => sum + r.sudah, 0);
    return {
      rows,
      total: { jumlah, sudah, belum: jumlah - sudah, persentase: jumlah > 0 ? sudah / jumlah : 0 },
    };
  }

  // Fallback: baca semua baris lalu agregasi di aplikasi.
  const students = await supabaseListStudents({});
  return aggregate(students);
}

async function supabaseMarkFrs(nim: string): Promise<MarkFrsResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  const { data, error } = await supabase
    .from(STUDENTS_TABLE)
    .update({ frs_sudah: true, updated_at: now() })
    .eq("nim", nim)
    .select(SELECT_COLUMNS)
    .maybeSingle();

  if (error) throw supabaseError("Gagal menandai FRS", error);
  if (!data) return { status: "not_found" };
  return { status: "ok", student: data as Student };
}

async function supabaseDeleteStudent(nim: string): Promise<DeleteStudentResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  const { data, error } = await supabase
    .from(STUDENTS_TABLE)
    .delete()
    .eq("nim", nim)
    .select(SELECT_COLUMNS)
    .maybeSingle();

  if (error) throw supabaseError("Gagal menghapus data mahasiswa", error);
  if (!data) return { status: "not_found" };
  return { status: "deleted", student: data as Student };
}

async function supabaseAddStudent(input: StudentInput): Promise<AddStudentResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  const { data: existing, error: existingError } = await supabase
    .from(STUDENTS_TABLE)
    .select(SELECT_COLUMNS)
    .eq("nim", input.nim)
    .maybeSingle();
  if (existingError) throw supabaseError("Gagal memeriksa NIM", existingError);
  if (existing) return { status: "duplicate", existing: existing as Student };

  const nowIso = now();
  const row = {
    id: randomUUID(),
    ...input,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const { data, error } = await supabase
    .from(STUDENTS_TABLE)
    .insert(row)
    .select(SELECT_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      const { data: raced } = await supabase
        .from(STUDENTS_TABLE)
        .select(SELECT_COLUMNS)
        .eq("nim", input.nim)
        .maybeSingle();
      if (raced) return { status: "duplicate", existing: raced as Student };
    }
    throw supabaseError("Gagal menyimpan mahasiswa", error);
  }
  return { status: "created", student: data as Student };
}

async function supabaseClasses(tahun?: string): Promise<ClassOption[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  let query = supabase.from(STUDENTS_TABLE).select("kelas, tahun_angkatan");
  if (tahun) query = query.eq("tahun_angkatan", tahun);
  const { data, error } = await query;
  if (error) throw supabaseError("Gagal membaca daftar kelas", error);

  const seen = new Set<string>();
  const options: ClassOption[] = [];
  for (const row of (data ?? []) as Array<{ kelas: string; tahun_angkatan: string }>) {
    const key = `${row.tahun_angkatan}||${row.kelas}`;
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ tahun_angkatan: row.tahun_angkatan, kelas: row.kelas });
  }
  options.sort(
    (a, b) =>
      a.tahun_angkatan.localeCompare(b.tahun_angkatan) ||
      a.kelas.localeCompare(b.kelas, "id", { sensitivity: "base" })
  );
  return options;
}

async function supabaseUpsertMany(
  rows: StudentInput[]
): Promise<{ inserted: number; updated: number }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase belum dikonfigurasi");

  const nims = rows.map((r) => r.nim);
  const existing = new Set<string>();
  for (let i = 0; i < nims.length; i += 200) {
    const chunk = nims.slice(i, i + 200);
    const { data, error } = await supabase
      .from(STUDENTS_TABLE)
      .select("nim")
      .in("nim", chunk);
    if (error) throw supabaseError("Gagal memeriksa duplikasi", error);
    for (const row of (data ?? []) as Array<{ nim: string }>) existing.add(row.nim);
  }

  const nowIso = now();
  const payload = rows.map((r) => ({ id: randomUUID(), ...r, created_at: nowIso, updated_at: nowIso }));
  for (let i = 0; i < payload.length; i += 200) {
    const chunk = payload.slice(i, i + 200);
    const { error } = await supabase
      .from(STUDENTS_TABLE)
      .upsert(chunk, { onConflict: "nim", ignoreDuplicates: false });
    if (error) throw supabaseError("Gagal menyimpan data hasil import", error);
  }

  let updated = 0;
  for (const row of rows) if (existing.has(row.nim)) updated += 1;
  return { inserted: rows.length - updated, updated };
}

/* ------------------------------------------------------------------ */
/* API publik lapisan data                                              */
/* ------------------------------------------------------------------ */

export async function listStudents(filter: StudentFilter = {}): Promise<Student[]> {
  if (getBackend() === "supabase") return supabaseListStudents(filter);

  const all = sortStudents(
    Array.from(memoryState().students.values()).filter((s) => matchesFilter(s, filter))
  );
  return filter.limit ? all.slice(0, filter.limit) : all;
}

export async function getStudentByNim(nim: string): Promise<Student | null> {
  if (getBackend() === "supabase") {
    const supabase = getSupabaseAdmin();
    if (!supabase) throw new Error("Supabase belum dikonfigurasi");
    const { data, error } = await supabase
      .from(STUDENTS_TABLE)
      .select(SELECT_COLUMNS)
      .eq("nim", nim)
      .maybeSingle();
    if (error) throw supabaseError("Gagal membaca data mahasiswa", error);
    return (data as Student | null) ?? null;
  }
  return memoryState().students.get(nim) ?? null;
}

export async function markFrs(nim: string): Promise<MarkFrsResult> {
  if (getBackend() === "supabase") return supabaseMarkFrs(nim);

  const state = memoryState();
  const student = state.students.get(nim);
  if (!student) return { status: "not_found" };
  const updated: Student = { ...student, frs_sudah: true, updated_at: now() };
  state.students.set(nim, updated);
  return { status: "ok", student: updated };
}

export async function addStudent(input: StudentInput): Promise<AddStudentResult> {
  if (getBackend() === "supabase") return supabaseAddStudent(input);

  const state = memoryState();
  const existing = state.students.get(input.nim);
  if (existing) return { status: "duplicate", existing };

  const student: Student = {
    id: randomUUID(),
    ...input,
    created_at: now(),
    updated_at: now(),
  };
  state.students.set(student.nim, student);
  return { status: "created", student };
}

export async function deleteStudent(nim: string): Promise<DeleteStudentResult> {
  if (getBackend() === "supabase") return supabaseDeleteStudent(nim);

  const state = memoryState();
  const student = state.students.get(nim);
  if (!student) return { status: "not_found" };
  state.students.delete(nim);
  return { status: "deleted", student };
}

export async function getSummary(): Promise<Summary> {
  if (getBackend() === "supabase") return supabaseSummary();
  return aggregate(Array.from(memoryState().students.values()));
}

export async function getClasses(tahun?: string): Promise<ClassOption[]> {
  if (getBackend() === "supabase") return supabaseClasses(tahun);

  const seen = new Set<string>();
  const options: ClassOption[] = [];
  for (const s of memoryState().students.values()) {
    if (tahun && s.tahun_angkatan !== tahun) continue;
    const key = `${s.tahun_angkatan}||${s.kelas}`;
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ tahun_angkatan: s.tahun_angkatan, kelas: s.kelas });
  }
  options.sort(
    (a, b) =>
      a.tahun_angkatan.localeCompare(b.tahun_angkatan) ||
      a.kelas.localeCompare(b.kelas, "id", { sensitivity: "base" })
  );
  return options;
}

/** Upsert banyak row sekaligus (dipakai import Excel). */
export async function upsertMany(
  rows: StudentInput[]
): Promise<{ inserted: number; updated: number }> {
  if (rows.length === 0) return { inserted: 0, updated: 0 };
  if (getBackend() === "supabase") return supabaseUpsertMany(rows);

  const state = memoryState();
  let inserted = 0;
  let updated = 0;
  const nowIso = now();
  for (const row of rows) {
    const existing = state.students.get(row.nim);
    if (existing) {
      state.students.set(row.nim, { ...existing, ...row, updated_at: nowIso });
      updated += 1;
    } else {
      state.students.set(row.nim, {
        id: randomUUID(),
        ...row,
        created_at: nowIso,
        updated_at: nowIso,
      });
      inserted += 1;
    }
  }
  return { inserted, updated };
}
