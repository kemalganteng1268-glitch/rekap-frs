-- Skema awal aplikasi Rekap FRS (Supabase / PostgreSQL)
-- Jalankan di Supabase Studio > SQL Editor, atau lewat CLI:
--   supabase db push

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  nim text not null unique,
  nama text not null,
  tahun_angkatan text not null,       -- contoh: "2024"
  kelas text not null,                -- contoh: "3 (Tiga) REGULER A"
  frs_sudah boolean not null default false,
  ket text not null default 'REG',    -- 'REG' atau 'KIP'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_nim on students (nim);
create index if not exists idx_students_tahun_kelas on students (tahun_angkatan, kelas);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists students_set_updated_at on students;
create trigger students_set_updated_at
  before update on students
  for each row
  execute function public.set_updated_at();

-- Rekap TOTAL per kelas, dihitung real-time (GROUP BY tahun_angkatan, kelas).
-- Tidak ada tabel khusus rekap: selalu dihitung dari data students.
create or replace function public.frs_summary()
returns table (
  tahun_angkatan text,
  kelas text,
  jumlah bigint,
  sudah bigint
)
language sql
stable
as $$
  select s.tahun_angkatan,
         s.kelas,
         count(*) as jumlah,
         count(*) filter (where s.frs_sudah) as sudah
    from students s
   group by s.tahun_angkatan, s.kelas
   order by s.tahun_angkatan, s.kelas;
$$;

-- Keamanan: baca bebas (dashboard tanpa login), tulis hanya lewat
-- service role key dari server (RLS aktif, tanpa policy tulis untuk anon).
alter table students enable row level security;

drop policy if exists "public read students" on students;
create policy "public read students"
  on students
  for select
  using (true);
