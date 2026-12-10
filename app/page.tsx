"use client";

import * as React from "react";
import Link from "next/link";
import {
  ClipboardCheckIcon,
  DownloadIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
  UserPlusIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { readApiError, useAccessCode } from "@/components/access-code-gate";
import type { ImportReport, Student, Summary } from "@/lib/types";

type Backend = "supabase" | "local";

function formatPersentase(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function StatCard({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <Card size="sm" className="gap-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          "tabular text-2xl leading-none font-semibold",
          accent ? "text-primary" : "text-foreground"
        )}
      >
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

function PersentaseBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div className="flex min-w-28 items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="tabular w-10 text-right text-xs text-muted-foreground">
        {pct}%
      </span>
    </div>
  );
}

export default function DashboardPage() {
  const { authorizedFetch } = useAccessCode();

  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [backend, setBackend] = React.useState<Backend>("local");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<Student[]>([]);
  const [searching, setSearching] = React.useState(false);

  const [importOpen, setImportOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [importResult, setImportResult] = React.useState<
    (ImportReport & { sheetsProcessed?: string[]; sheetsIgnored?: string[] }) | null
  >(null);

  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const loadSummary = React.useCallback(async () => {
    try {
      const res = await fetch("/api/students/summary");
      const data = (await res.json()) as Summary & { backend?: Backend; error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal memuat rekap");
      setSummary({ rows: data.rows, total: data.total });
      setBackend(data.backend === "supabase" ? "supabase" : "local");
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Gagal memuat rekap");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const runSearch = React.useCallback(async (value: string) => {
    const q = value.trim();
    if (!q) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/students?q=${encodeURIComponent(q)}&limit=25`);
      const data = (await res.json()) as { students?: Student[] };
      setResults(data.students ?? []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  React.useEffect(() => {
    const handle = window.setTimeout(() => void runSearch(query), 300);
    return () => window.clearTimeout(handle);
  }, [query, runSearch]);

  const handleImport = React.useCallback(async () => {
    if (!file) {
      setImportError("Pilih file Excel terlebih dahulu");
      return;
    }
    setImporting(true);
    setImportError(null);

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await authorizedFetch("/api/import", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as ImportReport & {
        error?: string;
        sheetsProcessed?: string[];
        sheetsIgnored?: string[];
      };

      if (!res.ok) {
        setImportError((await readApiError(res, "Import gagal")) as string);
        return;
      }

      setImportResult(data);
      toast.success(
        `Import selesai: ${data.inserted} baris baru, ${data.updated} baris diperbarui`
      );
      setFile(null);
      await loadSummary();
      if (query.trim()) void runSearch(query);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Gagal mengunggah file"
      );
    } finally {
      setImporting(false);
    }
  }, [authorizedFetch, file, loadSummary, query, runSearch]);

  const closeImportDialog = React.useCallback(() => {
    if (importing) return;
    setImportOpen(false);
    setImportError(null);
    setImportResult(null);
    setFile(null);
  }, [importing]);

  const handleDelete = React.useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await authorizedFetch(
        `/api/students/${encodeURIComponent(deleteTarget.nim)}`,
        { method: "DELETE" }
      );

      if (!res.ok) {
        setDeleteError(
          (await readApiError(res, "Gagal menghapus data")) as string
        );
        return;
      }

      toast.success(`Data ${deleteTarget.nama} (${deleteTarget.nim}) dihapus`);
      setDeleteTarget(null);
      setResults((prev) => prev.filter((s) => s.nim !== deleteTarget.nim));
      await loadSummary();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Gagal menghapus data"
      );
    } finally {
      setDeleting(false);
    }
  }, [authorizedFetch, deleteTarget, deleting, loadSummary]);

  const closeDeleteDialog = React.useCallback(() => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }, [deleting]);

  const total = summary?.total;
  const hasData = (total?.jumlah ?? 0) > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">
          Rekap Pengisian FRS
        </h1>
        <p className="text-sm text-muted-foreground">
          Semester Ganjil 2026/2027 · Program Studi Teknik Informatika
        </p>
        <p className="text-xs text-muted-foreground">
          {backend === "supabase"
            ? "Sumber data: Supabase (PostgreSQL)"
            : "Sumber data: penyimpanan lokal — isi NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY di .env untuk memakai Supabase"}
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total mahasiswa"
          value={loading ? "—" : String(total?.jumlah ?? 0)}
          hint="Seluruh angkatan"
        />
        <StatCard
          label="Sudah isi FRS"
          value={loading ? "—" : String(total?.sudah ?? 0)}
          hint="Status: Sudah"
          accent
        />
        <StatCard
          label="Belum isi FRS"
          value={loading ? "—" : String(total?.belum ?? 0)}
          hint="Status: Belum"
        />
        <StatCard
          label="Persentase"
          value={loading || !total ? "—" : formatPersentase(total.persentase)}
          hint="Rata-rata seluruh kelas"
          accent
        />
      </section>

      <section className="flex flex-wrap items-center gap-2">
        <a
          href="/api/export"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <DownloadIcon className="size-4" />
          Export Excel
        </a>
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <UploadIcon className="size-4" />
          Import Excel
        </Button>
        <Link
          href="/mark"
          className={cn(buttonVariants({ variant: "default" }))}
        >
          <ClipboardCheckIcon className="size-4" />
          Tandai Sudah Mengisi FRS
        </Link>
        <Link
          href="/add"
          className={cn(buttonVariants({ variant: "secondary" }))}
        >
          <UserPlusIcon className="size-4" />
          Input Data FRS Baru
        </Link>
        <Button
          variant="ghost"
          onClick={() => {
            setLoading(true);
            void loadSummary();
          }}
          disabled={loading}
        >
          Muat ulang
        </Button>
      </section>

      {loadError ? (
        <Card size="sm" className="border-destructive/40">
          <p className="text-sm text-destructive">{loadError}</p>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Rekap per kelas</CardTitle>
          <CardDescription>
            Dihitung langsung dari data mahasiswa — jumlah, jumlah sudah isi FRS,
            dan persentase.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Memuat rekap…
            </p>
          ) : !hasData ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                Belum ada data mahasiswa di database.
              </p>
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <UploadIcon className="size-4" />
                Import file Excel rekap lama
              </Button>
            </div>
          ) : (
            <div className="-mx-(--card-spacing) overflow-x-auto px-(--card-spacing)">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">No</TableHead>
                    <TableHead className="w-20">Tahun</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead className="text-right">Jumlah</TableHead>
                    <TableHead className="text-right">Sudah isi FRS</TableHead>
                    <TableHead className="text-right">Belum</TableHead>
                    <TableHead className="w-44">Persentase</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary?.rows.map((row, index) => (
                    <TableRow key={`${row.tahun_angkatan}-${row.kelas}`}>
                      <TableCell className="tabular text-center text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="tabular">
                        {row.tahun_angkatan}
                      </TableCell>
                      <TableCell className="font-medium">{row.kelas}</TableCell>
                      <TableCell className="tabular text-right">
                        {row.jumlah}
                      </TableCell>
                      <TableCell className="tabular text-right text-primary">
                        {row.sudah}
                      </TableCell>
                      <TableCell className="tabular text-right text-muted-foreground">
                        {row.jumlah - row.sudah}
                      </TableCell>
                      <TableCell>
                        <PersentaseBar value={row.persentase} />
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell className="text-center">Σ</TableCell>
                    <TableCell>Semua</TableCell>
                    <TableCell className="font-semibold">TOTAL</TableCell>
                    <TableCell className="tabular text-right font-semibold">
                      {summary?.total.jumlah ?? 0}
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold text-primary">
                      {summary?.total.sudah ?? 0}
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold">
                      {summary?.total.belum ?? 0}
                    </TableCell>
                    <TableCell className="tabular font-semibold">
                      {summary ? formatPersentase(summary.total.persentase) : "0%"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cari mahasiswa</CardTitle>
          <CardDescription>
            Cari berdasarkan NIM atau nama untuk mengecek status FRS.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="relative">
            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ketik NIM atau nama mahasiswa…"
              className="pl-9"
              aria-label="Cari mahasiswa"
            />
          </div>

          {query.trim() ? (
            searching ? (
              <p className="text-sm text-muted-foreground">Mencari…</p>
            ) : results.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada mahasiswa yang cocok.
              </p>
            ) : (
              <div className="-mx-(--card-spacing) overflow-x-auto px-(--card-spacing)">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>NIM</TableHead>
                      <TableHead>Nama</TableHead>
                      <TableHead>Tahun</TableHead>
                      <TableHead>Kelas</TableHead>
                      <TableHead>Ket</TableHead>
                      <TableHead>Status FRS</TableHead>
                      <TableHead className="w-20 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((student) => (
                      <TableRow key={student.nim}>
                        <TableCell className="tabular">{student.nim}</TableCell>
                        <TableCell className="font-medium">
                          {student.nama}
                        </TableCell>
                        <TableCell className="tabular">
                          {student.tahun_angkatan}
                        </TableCell>
                        <TableCell>{student.kelas}</TableCell>
                        <TableCell>{student.ket}</TableCell>
                        <TableCell>
                          <Badge
                            variant={student.frs_sudah ? "default" : "outline"}
                            className={
                              student.frs_sudah
                                ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                                : "border-border text-muted-foreground"
                            }
                          >
                            {student.frs_sudah ? "Sudah" : "Belum"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => {
                              setDeleteTarget(student);
                              setDeleteError(null);
                            }}
                          >
                            <Trash2Icon className="size-3.5" />
                            Hapus
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              Mulai mengetik untuk mencari.
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={importOpen} onOpenChange={(next: boolean) => next ? setImportOpen(true) : closeImportDialog()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import Excel rekap FRS</DialogTitle>
            <DialogDescription>
              File <span className="text-foreground">.xlsx</span> lama akan
              diparse per blok kelas lalu disimpan ke database. NIM yang sudah
              ada akan diperbarui (tidak diduplikasi).
            </DialogDescription>
          </DialogHeader>

          {importResult ? (
            <div className="grid gap-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-border bg-muted/40 p-2">
                  <p className="tabular text-lg font-semibold">
                    {importResult.processed}
                  </p>
                  <p className="text-xs text-muted-foreground">Diproses</p>
                </div>
                <div className="rounded-lg border border-border bg-muted/40 p-2">
                  <p className="tabular text-lg font-semibold text-primary">
                    {importResult.inserted}
                  </p>
                  <p className="text-xs text-muted-foreground">Baru</p>
                </div>
                <div className="rounded-lg border border-border bg-muted/40 p-2">
                  <p className="tabular text-lg font-semibold">
                    {importResult.updated}
                  </p>
                  <p className="text-xs text-muted-foreground">Diperbarui</p>
                </div>
              </div>

              {importResult.sheetsIgnored?.length ? (
                <p className="text-xs text-muted-foreground">
                  Sheet dilewati (bukan data mahasiswa):{" "}
                  {importResult.sheetsIgnored.join(", ")}
                </p>
              ) : null}

              <div className="max-h-44 overflow-y-auto rounded-lg border border-border">
                <p className="border-b border-border bg-muted/40 px-3 py-2 text-xs font-medium">
                  {importResult.skipped.length} baris dilewati
                </p>
                {importResult.skipped.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    Tidak ada.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {importResult.skipped.map((item, index) => (
                      <li
                        key={`${item.sheet}-${item.row}-${index}`}
                        className="px-3 py-1.5 text-xs text-muted-foreground"
                      >
                        Sheet {item.sheet}, baris {item.row}: {item.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              <label className="grid cursor-pointer gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground">
                <input
                  type="file"
                  accept=".xlsx,.xlsm,.xls"
                  className="sr-only"
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    setFile(selected);
                    setImportError(null);
                  }}
                />
                {file ? (
                  <span className="font-medium text-foreground">
                    {file.name}
                  </span>
                ) : (
                  <span>Klik untuk memilih file Excel rekap</span>
                )}
              </label>
              {importError ? (
                <p className="text-xs font-medium text-destructive">
                  {importError}
                </p>
              ) : null}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={closeImportDialog}
              disabled={importing}
            >
              {importResult ? "Tutup" : "Batal"}
            </Button>
            {!importResult ? (
              <Button onClick={handleImport} disabled={importing || !file}>
                {importing ? "Mengimport…" : "Import sekarang"}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(next: boolean) => (next ? setDeleteTarget(deleteTarget) : closeDeleteDialog())}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-destructive/15 text-destructive ring-1 ring-destructive/30">
                <Trash2Icon className="size-4" />
              </span>
              Hapus data mahasiswa?
            </DialogTitle>
            <DialogDescription>
              Data berikut akan dihapus permanen dari database dan tidak
              muncul lagi di rekap maupun export.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget ? (
            <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">NIM</span>
                <span className="tabular font-medium">{deleteTarget.nim}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Nama</span>
                <span className="font-medium">{deleteTarget.nama}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Kelas</span>
                <span>{deleteTarget.kelas}</span>
              </div>
            </div>
          ) : null}

          {deleteError ? (
            <p className="text-xs font-medium text-destructive">{deleteError}</p>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={closeDeleteDialog} disabled={deleting}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={deleting}
            >
              {deleting ? "Menghapus…" : "Ya, hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
