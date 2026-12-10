import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type GlobalWithClient = typeof globalThis & { __frsSupabase?: SupabaseClient };

/**
 * Aplikasi memakai Supabase begitu kunci API diisi di `.env`.
 * Selama belum diisi, lapisan data (lib/db.ts) jalan mode lokal in-memory
 * supaya aplikasi tetap bisa dipakai untuk uji coba.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

/**
 * Client Supabase khusus server. Memakai `SUPABASE_SERVICE_ROLE_KEY`
 * (tidak pernah dikirim ke browser) supaya aksi tulis tidak tergantung RLS.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;

  const g = globalThis as GlobalWithClient;
  if (g.__frsSupabase) return g.__frsSupabase;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const client = createClient(url, key as string, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  g.__frsSupabase = client;
  return client;
}
