"use client";

import * as React from "react";
import { KeyRoundIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AccessGateValue = {
  /**
   * Jalankan fetch untuk aksi tulis. Otomatis meminta kode akses dulu
   * (bila sesi belum terverifikasi) dan mengulang request setelah kode benar.
   */
  authorizedFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  /** Buka dialog kode akses secara paksa. Mengembalikan false kalau dibatalkan. */
  requestAccess: () => Promise<boolean>;
};

const AccessGateContext = React.createContext<AccessGateValue | null>(null);

export function useAccessCode(): AccessGateValue {
  const context = React.useContext(AccessGateContext);
  if (!context) {
    throw new Error("useAccessCode harus dipakai di dalam AccessGateProvider");
  }
  return context;
}

function unauthorizedResponse(message: string): Response {
  return new Response(
    JSON.stringify({ status: "unauthorized", error: message }),
    { status: 401, headers: { "Content-Type": "application/json" } }
  );
}

export function AccessGateProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  /** Status verifikasi pada sesi browser ini (server tetap jadi penentu). */
  const verifiedRef = React.useRef(false);
  const resolversRef = React.useRef<Array<(ok: boolean) => void>>([]);
  const openRef = React.useRef(false);

  const settle = React.useCallback((ok: boolean) => {
    openRef.current = false;
    setOpen(false);
    setCode("");
    setError(null);
    setSubmitting(false);
    const resolvers = resolversRef.current;
    resolversRef.current = [];
    for (const resolve of resolvers) resolve(ok);
  }, []);

  const requestAccess = React.useCallback((): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      resolversRef.current.push(resolve);
      if (!openRef.current) {
        openRef.current = true;
        setCode("");
        setError(null);
        setOpen(true);
      }
    });
  }, []);

  /** Tanya server: apakah browser ini sudah punya sesi edit yang valid? */
  const checkSession = React.useCallback(async (): Promise<boolean> => {
    if (verifiedRef.current) return true;
    try {
      const res = await fetch("/api/verify-code", { method: "GET" });
      const data = (await res.json().catch(() => ({ verified: false }))) as {
        verified?: boolean;
      };
      if (data.verified) {
        verifiedRef.current = true;
        return true;
      }
    } catch {
      /* dianggap belum terverifikasi */
    }
    return false;
  }, []);

  const authorizedFetch = React.useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (!(await checkSession())) {
        const approved = await requestAccess();
        if (!approved) {
          return unauthorizedResponse(
            "Aksi dibatalkan — kode akses diperlukan untuk menyimpan data"
          );
        }
      }

      let response = await fetch(input, init);

      if (response.status === 401) {
        // Sesi kedaluwarsa di tengah jalan -> minta kode lagi lalu ulangi.
        verifiedRef.current = false;
        const approved = await requestAccess();
        if (!approved) return response;
        response = await fetch(input, init);
      }

      if (response.status !== 401) verifiedRef.current = true;
      return response;
    },
    [checkSession, requestAccess]
  );

  const handleSubmit = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submitting) return;
      setSubmitting(true);
      setError(null);

      try {
        const res = await fetch("/api/verify-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };

        if (!res.ok) {
          setError(data.error || "Kode akses salah");
          setSubmitting(false);
          return;
        }

        verifiedRef.current = true;
        toast.success("Kode akses terverifikasi ");
        settle(true);
      } catch {
        setError("Gagal menghubungi server");
        setSubmitting(false);
      }
    },
    [code, settle, submitting]
  );

  const value = React.useMemo<AccessGateValue>(
    () => ({ authorizedFetch, requestAccess }),
    [authorizedFetch, requestAccess]
  );

  return (
    <AccessGateContext.Provider value={value}>
      {children}
      <Dialog
        open={open}
        onOpenChange={(next: boolean) => {
          if (!next && openRef.current) settle(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-primary/15 text-primary ring-1 ring-primary/30">
                <KeyRoundIcon className="size-4" />
              </span>
              Kode Akses
            </DialogTitle>
            <DialogDescription>
              Masukkan kode akses untuk melakukan perubahan data (menandai FRS,
              menambah mahasiswa, menghapus data, import Excel).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="access-code">Kode akses</Label>
              <Input
                id="access-code"
                type="password"
                autoFocus
                autoComplete="off"
                placeholder="••••••••"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-invalid={error ? true : undefined}
              />
              {error ? (
                <p className="text-xs font-medium text-destructive">{error}</p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => settle(false)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting || code.length === 0}>
                {submitting ? "Memeriksa…" : "Verifikasi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AccessGateContext.Provider>
  );
}

/** Baca pesan error JSON dari response API aksi tulis. */
export async function readApiError(
  response: Response,
  fallback = "Terjadi kesalahan"
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}
