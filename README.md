# Sistem Tracking & Mutasi Alat Stasioner

Aplikasi pemantauan lokasi dan riwayat mutasi alat stasioner, dibangun dengan Next.js 14 (App Router), TypeScript, dan Tailwind CSS. Data disimpan di **Supabase** (Postgres + Realtime) sehingga **semua perangkat — dashboard, generator QR, dan terminal scanner di HP mana pun — melihat data yang sama secara real-time**, tanpa perlu refresh manual.

## 1. Buat project Supabase (gratis)

1. Daftar/masuk di [supabase.com](https://supabase.com) dan buat project baru.
2. Buka **SQL Editor** di dashboard Supabase, tempel seluruh isi file [`supabase.sql`](./supabase.sql) dari repo ini, lalu klik **Run**. Ini akan membuat tabel `alat`, `ruangan`, `petugas`, `mutasi`, mengaktifkan Realtime, dan mengisi data awal (seed).
3. Buka **Project Settings → API**, salin nilai **Project URL** dan **anon public key**.

## 2. Jalankan secara lokal

```bash
cp .env.example .env.local
# isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local

npm install
npm run dev
```

Buka `http://localhost:3000`.

## 3. Deploy ke Vercel

1. Push folder ini ke repositori GitHub.
2. Import repositori tersebut di [vercel.com/new](https://vercel.com/new).
3. Sebelum deploy, buka tab **Environment Variables** dan tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Klik **Deploy**.

Setelah live, buka URL Vercel-nya dari perangkat mana pun (laptop untuk dashboard, HP untuk scanner) — semuanya otomatis tersinkron karena memakai database yang sama.

## Struktur Halaman

- `/` — Dashboard: statistik ringkas, status lokasi alat, riwayat mutasi dengan pencarian. Auto-update saat ada mutasi baru dari perangkat lain.
- `/generate` — Formulir tambah Alat/Ruangan/Petugas + pratinjau & cetak label QR Code.
- `/scanner` — Terminal pemindaian 3 langkah: **Scan QR Petugas → Scan QR Alat → Scan QR Ruangan tujuan**, lalu mutasi tercatat otomatis ke database bersama.

## Alur Pemindaian

**Konfigurasi awal (sekali per terminal/perangkat):**
Saat pertama kali membuka `/scanner` di suatu perangkat, akan muncul layar **"Konfigurasi Terminal"** — pindai atau pilih ruangan tempat terminal itu berada. Pilihan ini tersimpan di perangkat tersebut (localStorage), sehingga terminal "mengingat" lokasinya sendiri dan tidak perlu di-setup ulang setiap kali dipakai.

**Pemindaian mutasi (setiap kali dipakai):**
1. **Scan QR Petugas** — arahkan kamera ke kartu QR petugas, atau pilih dari daftar.
2. **Scan QR Alat** — arahkan kamera ke label QR alat, atau cari & pilih dari daftar. Begitu alat cocok, mutasi **langsung tersimpan otomatis** menuju ruangan tempat terminal ini berada — tidak perlu scan/pilih ruangan lagi setiap transaksi.

Ruangan tujuan bisa diganti kapan pun lewat tombol **"Ganti"** di pojok kanan atas halaman scanner (misalnya jika terminal fisik dipindahkan ke ruangan lain).

Karena semua data tersimpan di Supabase (bukan localStorage untuk data alat/petugas/ruangan/mutasi), QR yang dicetak dari satu perangkat bisa langsung dipindai dari perangkat lain mana pun, selama sudah tersimpan lewat halaman `/generate`.

## Keamanan

File `supabase.sql` membuka akses baca/tulis publik (via anon key) tanpa login, agar mudah dipakai lintas perangkat tanpa proses autentikasi. Karena itu, jangan sebarkan URL + anon key project ke pihak luar. Untuk kebutuhan produksi dengan banyak pengguna, tambahkan Supabase Auth dan perketat Row Level Security Policy di `supabase.sql`.

## Catatan

Jika `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` belum diisi, aplikasi akan menampilkan pesan peringatan "Database belum terhubung" pada setiap halaman.
