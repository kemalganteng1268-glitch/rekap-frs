"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightIcon, CheckCircle2Icon, SearchXIcon } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAccessCode } from "@/components/access-code-gate";
import { isValidNim, normalizeNim } from "@/lib/nim";

type StudentResult = {
  nim: string;
  nama: string;
  kelas: string;
  ket: string;
  frs_sudah: boolean;
};

type Phase = "idle" | "loading" | "success" | "notfound" | "error";

export default function MarkFrsPage() {
  const { authorizedFetch } = useAccessCode();

  const [nim, setNim] = React.useState("");
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [message, setMessage] = React.useState<string | null>(null);
  const [student, setStudent] = React.useState<StudentResult | null>(null);
  const [lastNim, setLastNim] = React.useState("");

  const reset = () => {
    setPhase("idle");
    setMessage(null);
    setStudent(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase === "loading") return;

    const normalized = normalizeNim(nim);
    if (!isValidNim(normalized)) {
      setPhase("error");
      setMessage("Format NIM tidak valid. Contoh format: D112411001");
      setStudent(null);
      return;
    }

    setPhase("loading");
    setMessage(null);
    setStudent(null);
    setLastNim(normalized);

    try {
      const res = await authorizedFetch("/api/mark-frs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nim: normalized }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        error?: string;
        student?: StudentResult;
      };

      if (res.status === 404 || data.status === "not_found") {
        setPhase("notfound");
        setMessage("Data FRS tidak ada");
        return;
      }

      if (!res.ok || !data.student) {
        setPhase("error");
        setMessage(data.error || "Gagal memproses permintaan");
        return;
      }

      setPhase("success");
      setStudent(data.student);
      toast.success(`Status FRS diperbarui: ${data.student.nama}`);
    } catch {
      setPhase("error");
      setMessage("Gagal menghubungi server");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">
          Tambahkan Sudah Mengisi FRS
        </h1>
        <p className="text-sm text-muted-foreground">
          Cukup masukkan NIM — kelas dan data lain mahasiswa tidak diubah.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>NIM mahasiswa</CardTitle>
          <CardDescription>
            Format NIM: <span className="text-foreground">D1</span> + 8 digit
            angka (10 karakter), contoh D112411001.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="nim">NIM</Label>
              <Input
                id="nim"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="D112411001"
                value={nim}
                onChange={(event) => {
                  const value = event.target.value.toUpperCase();
                  setNim(value);
                  if (phase !== "loading") reset();
                }}
                className="tabular text-base tracking-widest"
                aria-invalid={phase === "error" ? true : undefined}
              />
            </div>

            <Button type="submit" disabled={phase === "loading"}>
              {phase === "loading" ? "Memeriksa…" : "Tandai sudah mengisi FRS"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {phase === "success" && student ? (
        <Card
          size="sm"
          className="gap-3 border-primary/40 bg-primary/5"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="grid gap-1">
              <p className="text-sm font-semibold text-foreground">
                {student.nama}
              </p>
              <p className="text-xs text-muted-foreground">
                Kelas {student.kelas} · NIM {student.nim}
              </p>
            </div>
            <Badge
              className="ml-auto bg-primary/15 text-primary ring-1 ring-primary/30"
              variant="outline"
            >
              Sudah
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={reset}>
              Tandai NIM lain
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

      {phase === "notfound" ? (
        <Card size="sm" className="gap-3" aria-live="polite">
          <div className="flex items-start gap-3">
            <SearchXIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <div className="grid gap-1">
              <p className="text-sm font-semibold text-foreground">
                Data FRS tidak ada
              </p>
              <p className="text-xs text-muted-foreground">
                NIM <span className="tabular">{lastNim}</span> belum terdaftar
                di database.
              </p>
            </div>
          </div>
          <Link
            href={`/add?nim=${encodeURIComponent(lastNim)}`}
            className={cn(buttonVariants({ variant: "default" }), "w-fit")}
          >
            Input Data FRS Baru
            <ArrowRightIcon className="size-4" />
          </Link>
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
