"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2Icon, CircleAlertIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccessCode } from "@/components/access-code-gate";
import { isValidNim, normalizeNim, parseTahunFromNim } from "@/lib/nim";
import type { Student } from "@/lib/types";

type Phase = "idle" | "loading" | "created" | "duplicate" | "error";

function AddStudentForm() {
  const searchParams = useSearchParams();
  const { authorizedFetch } = useAccessCode();

  const [nim, setNim] = React.useState(() =>
    normalizeNim(searchParams.get("nim") ?? "")
  );
  const [nama, setNama] = React.useState("");
  const [kelas, setKelas] = React.useState("");
  const [kelasBaru, setKelasBaru] = React.useState("");
  const [frsSudah, setFrsSudah] = React.useState(false);
  const [ket, setKet] = React.useState("REG");

  const [classes, setClasses] = React.useState<string[]>([]);
  const [classesLoading, setClassesLoading] = React.useState(false);

  const [phase, setPhase] = React.useState<Phase>("idle");
  const [message, setMessage] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState<Student | null>(null);

  const tahun = parseTahunFromNim(nim);
  const kelasBaruMode = classes.length === 0 && !classesLoading;
  const kelasValue = kelasBaruMode ? kelasBaru.trim() : kelas;

  // Daftar kelas ikut tahun angkatan hasil parse NIM (untuk dropdown).
  React.useEffect(() => {
    if (!tahun) {
      setClasses([]);
      return;
    }
    let cancelled = false;
    setClassesLoading(true);

    (async () => {
      try {
        const res = await fetch(
          `/api/classes?tahun=${encodeURIComponent(tahun)}`
        );
        const data = (await res.json()) as {
          classes?: Array<{ kelas: string }>;
        };
        if (cancelled) return;
        const list = (data.classes ?? []).map((item) => item.kelas);
        setClasses(list);
        setKelas((prev) => (prev && !list.includes(prev) ? "" : prev));
      } catch {
        if (!cancelled) setClasses([]);
      } finally {
        if (!cancelled) setClassesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tahun]);

  const reset = () => {
    setPhase("idle");
    setMessage(null);
    setSaved(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase === "loading") return;

    const normalizedNim = normalizeNim(nim);
    const normalizedNama = nama.trim();

    if (!isValidNim(normalizedNim)) {
      setPhase("error");
      setMessage("Format NIM tidak valid. Contoh format: D112411001");
      return;
    }
    if (!normalizedNama) {
      setPhase("error");
      setMessage("Nama wajib diisi");
      return;
    }
    if (!kelasValue) {
      setPhase("error");
      setMessage(
        kelasBaruMode
          ? "Nama kelas wajib diisi"
          : "Kelas harus dipilih dari daftar"
      );
      return;
    }

    setPhase("loading");
    setMessage(null);
    setSaved(null);

    try {
      const res = await authorizedFetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nim: normalizedNim,
          nama: normalizedNama,
          kelas: kelasValue,
          frs_sudah: frsSudah,
          ket,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        error?: string;
        student?: Student;
      };

      if (res.status === 409 || data.status === "duplicate") {
        setPhase("duplicate");
        setMessage(data.error || "NIM ini sudah terdaftar");
        return;
      }

      if (!res.ok || !data.student) {
        setPhase("error");
        setMessage(data.error || "Gagal menyimpan data");
        return;
      }

      setPhase("created");
      setSaved(data.student);
      toast.success(`Data tersimpan: ${data.student.nama}`);
    } catch {
      setPhase("error");
      setMessage("Gagal menghubungi server");
    }
  };

  const clearAndStartOver = () => {
    setNim("");
    setNama("");
    setKelas("");
    setKelasBaru("");
    setFrsSudah(false);
    setKet("REG");
    reset();
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">
          Input Data FRS Baru
        </h1>
        <p className="text-sm text-muted-foreground">
          Tambahkan mahasiswa yang belum ada di data rekap.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Data mahasiswa</CardTitle>
          <CardDescription>
            Tahun angkatan terisi otomatis dari NIM. Kelas diambil dari daftar
            kelas yang sudah ada untuk tahun tersebut.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="add-nim">NIM</Label>
              <Input
                id="add-nim"
                autoComplete="off"
                spellCheck={false}
                placeholder="D112411001"
                value={nim}
                onChange={(event) => {
                  setNim(event.target.value.toUpperCase());
                  if (phase !== "loading") reset();
                }}
                className="tabular tracking-widest"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="add-nama">Nama</Label>
              <Input
                id="add-nama"
                autoComplete="off"
                placeholder="Nama lengkap mahasiswa"
                value={nama}
                onChange={(event) => {
                  setNama(event.target.value);
                  if (phase !== "loading") reset();
                }}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="add-tahun">Tahun</Label>
              <Input
                id="add-tahun"
                readOnly
                value={tahun ?? ""}
                placeholder={nim ? "—" : "otomatis dari NIM"}
                className="tabular text-muted-foreground"
                aria-describedby="tahun-hint"
              />
              <p id="tahun-hint" className="text-xs text-muted-foreground">
                Otomatis dari NIM
                {tahun ? ` · angkatan ${tahun}` : ""}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="add-kelas">Kelas</Label>
              {kelasBaruMode ? (
                <>
                  <Input
                    id="add-kelas"
                    autoComplete="off"
                    placeholder="Nama kelas baru, misal 5 (Lima) REGULER A"
                    value={kelasBaru}
                    onChange={(event) => {
                      setKelasBaru(event.target.value);
                      if (phase !== "loading") reset();
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Belum ada kelas untuk tahun ini — ketik nama kelas baru.
                  </p>
                </>
              ) : (
                <>
                  <Select
                    value={kelas || null}
                    items={classes.map((item) => ({ value: item, label: item }))}
                    onValueChange={(value) => {
                      setKelas(typeof value === "string" ? value : "");
                      if (phase !== "loading") reset();
                    }}
                    disabled={classesLoading || !tahun}
                  >
                    <SelectTrigger className="w-full" id="add-kelas">
                      <SelectValue
                        placeholder={
                          classesLoading
                            ? "Memuat daftar kelas…"
                            : "Pilih kelas"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!classesLoading && !tahun ? (
                    <p className="text-xs text-muted-foreground">
                      Masukkan NIM yang valid terlebih dahulu.
                    </p>
                  ) : null}
                </>
              )}
            </div>

            <div className="grid gap-3">
              <Label htmlFor="add-ket">KET</Label>
              <Select
                value={ket}
                items={[
                  { value: "REG", label: "REG (Reguler)" },
                  { value: "KIP", label: "KIP (KIP-Kuliah)" },
                ]}
                onValueChange={(value) => {
                  setKet(value === "KIP" ? "KIP" : "REG");
                  if (phase !== "loading") reset();
                }}
              >
                <SelectTrigger className="w-full" id="add-ket">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="REG">REG (Reguler)</SelectItem>
                  <SelectItem value="KIP">KIP (KIP-Kuliah)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox
                checked={frsSudah}
                onCheckedChange={(checked) => {
                  setFrsSudah(checked === true);
                  if (phase !== "loading") reset();
                }}
                aria-label="Sudah mengisi FRS"
              />
              <span>Sudah mengisi FRS</span>
              <span className="text-xs text-muted-foreground">
                (opsional, default belum)
              </span>
            </label>

            <Button type="submit" disabled={phase === "loading"}>
              {phase === "loading" ? "Menyimpan…" : "Simpan data"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {phase === "created" && saved ? (
        <Card
          size="sm"
          className="gap-3 border-primary/40 bg-primary/5"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="grid gap-1">
              <p className="text-sm font-semibold text-foreground">
                {saved.nama}
              </p>
              <p className="text-xs text-muted-foreground">
                NIM {saved.nim} · {saved.tahun_angkatan} · {saved.kelas} ·{" "}
                {saved.ket}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={clearAndStartOver}>
              Tambah mahasiswa lain
            </Button>
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "ghost" }))}
            >
              Lihat rekap dashboard
            </Link>
          </div>
        </Card>
      ) : null}

      {phase === "duplicate" && message ? (
        <Card
          size="sm"
          className="gap-3 border-destructive/40 bg-destructive/5"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <CircleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
            <p className="text-sm font-medium text-destructive">{message}</p>
          </div>
        </Card>
      ) : null}

      {phase === "error" && message ? (
        <Card
          size="sm"
          className="border-destructive/40 bg-destructive/5"
          aria-live="polite"
        >
          <p className="text-sm font-medium text-destructive">{message}</p>
        </Card>
      ) : null}
    </div>
  );
}

export default function AddPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-16 text-center text-sm text-muted-foreground">
          Memuat form…
        </div>
      }
    >
      <AddStudentForm />
    </React.Suspense>
  );
}
