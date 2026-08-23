-- =========================================================================
-- Sistem Tracking & Mutasi Alat Stasioner — Skema Database Supabase
-- =========================================================================
-- Cara pakai: buka project Supabase kamu -> SQL Editor -> New query ->
-- tempel seluruh isi file ini -> Run.
-- =========================================================================

create extension if not exists pgcrypto;

-- ---------- Tabel Alat ----------
create table if not exists public.alat (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  kategori text not null,
  status text not null default 'Tersedia',
  lokasi_saat_ini text not null,
  tanggal_ditambahkan timestamptz not null default now()
);

-- ---------- Tabel Ruangan ----------
create table if not exists public.ruangan (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  gedung text not null
);

-- ---------- Tabel Petugas ----------
create table if not exists public.petugas (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  jabatan text not null
);

-- ---------- Tabel Mutasi ----------
create table if not exists public.mutasi (
  id uuid primary key default gen_random_uuid(),
  alat_id uuid references public.alat(id) on delete set null,
  alat_nama text not null,
  alat_kode text not null,
  petugas_id uuid references public.petugas(id) on delete set null,
  petugas_nama text not null,
  lokasi_asal text not null,
  lokasi_tujuan text not null,
  waktu timestamptz not null default now(),
  status text not null,
  keterangan text not null
);

create index if not exists mutasi_waktu_idx on public.mutasi (waktu desc);

-- =========================================================================
-- Row Level Security — dibuka untuk akses publik (anon key) agar semua
-- perangkat (dashboard, generator, terminal scanner) bisa baca & tulis
-- tanpa login. Cocok untuk penggunaan internal/terpercaya.
--
-- PENTING: karena tidak ada autentikasi pengguna, siapa pun yang punya
-- URL + anon key project ini bisa membaca dan mengubah data. Jangan
-- publikasikan anon key di tempat umum. Untuk keamanan lebih ketat di
-- kemudian hari, tambahkan Supabase Auth dan ganti policy di bawah agar
-- mensyaratkan auth.uid().
-- =========================================================================

alter table public.alat enable row level security;
alter table public.ruangan enable row level security;
alter table public.petugas enable row level security;
alter table public.mutasi enable row level security;

drop policy if exists "public read alat" on public.alat;
drop policy if exists "public write alat" on public.alat;
create policy "public read alat" on public.alat for select using (true);
create policy "public write alat" on public.alat for all using (true) with check (true);

drop policy if exists "public read ruangan" on public.ruangan;
drop policy if exists "public write ruangan" on public.ruangan;
create policy "public read ruangan" on public.ruangan for select using (true);
create policy "public write ruangan" on public.ruangan for all using (true) with check (true);

drop policy if exists "public read petugas" on public.petugas;
drop policy if exists "public write petugas" on public.petugas;
create policy "public read petugas" on public.petugas for select using (true);
create policy "public write petugas" on public.petugas for all using (true) with check (true);

drop policy if exists "public read mutasi" on public.mutasi;
drop policy if exists "public write mutasi" on public.mutasi;
create policy "public read mutasi" on public.mutasi for select using (true);
create policy "public write mutasi" on public.mutasi for all using (true) with check (true);

-- RLS policies alone are not enough — Postgres also requires the anon/
-- authenticated roles to have base table privileges granted, or every
-- query fails with "permission denied for table ...", even with a
-- permissive policy in place.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete
  on public.alat, public.ruangan, public.petugas, public.mutasi
  to anon, authenticated;

-- =========================================================================
-- Realtime — aktifkan replikasi perubahan agar Dashboard & Terminal
-- Scanner di perangkat lain langsung menerima update tanpa refresh.
-- =========================================================================

alter publication supabase_realtime add table public.alat;
alter publication supabase_realtime add table public.ruangan;
alter publication supabase_realtime add table public.petugas;
alter publication supabase_realtime add table public.mutasi;

-- =========================================================================
-- Data awal (seed) — hanya dimasukkan jika tabel masih kosong.
-- =========================================================================

insert into public.ruangan (kode, nama, gedung)
select * from (values
  ('R-101', 'Ruang Server', 'Gedung A'),
  ('R-102', 'Ruang Rapat Utama', 'Gedung A'),
  ('R-201', 'Laboratorium Jaringan', 'Gedung B'),
  ('R-GDG', 'Gudang Peralatan', 'Gedung C')
) as seed(kode, nama, gedung)
where not exists (select 1 from public.ruangan);

insert into public.petugas (kode, nama, jabatan)
select * from (values
  ('PT-001', 'Andi Saputra', 'Teknisi Senior'),
  ('PT-002', 'Siti Rahma', 'Staf Inventaris'),
  ('PT-003', 'Budi Hartono', 'Teknisi Jaringan')
) as seed(kode, nama, jabatan)
where not exists (select 1 from public.petugas);

insert into public.alat (kode, nama, kategori, status, lokasi_saat_ini)
select * from (values
  ('AL-0001', 'Proyektor Epson EB-X41', 'Perangkat Presentasi', 'Tersedia', 'Ruang Rapat Utama'),
  ('AL-0002', 'Switch Cisco 24-Port', 'Perangkat Jaringan', 'Digunakan', 'Ruang Server'),
  ('AL-0003', 'Laptop Inventaris Dell 3420', 'Komputer', 'Tersedia', 'Gudang Peralatan')
) as seed(kode, nama, kategori, status, lokasi_saat_ini)
where not exists (select 1 from public.alat);
