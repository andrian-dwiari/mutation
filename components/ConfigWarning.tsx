import { supabaseConfigError } from "@/lib/supabaseClient";

export default function ConfigWarning() {
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex items-start gap-3">
      <span className="h-9 w-9 shrink-0 rounded-lg bg-white border border-amber-200 text-warning flex items-center justify-center">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
      </span>
      <div className="text-sm">
        <p className="font-bold text-navy-950">Database belum terhubung</p>

        {supabaseConfigError && (
          <p className="text-warning font-medium mt-1.5 mb-1">{supabaseConfigError}</p>
        )}

        <p className="text-muted mt-1">
          Tambahkan environment variable{" "}
          <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-xs font-mono">
            NEXT_PUBLIC_SUPABASE_URL
          </code>{" "}
          dan{" "}
          <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-xs font-mono">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>{" "}
          di pengaturan proyek Vercel (atau file <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-xs font-mono">.env.local</code> saat menjalankan lokal), lalu jalankan skrip <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-xs font-mono">supabase.sql</code> di SQL Editor Supabase. Setelah mengubah environment variable di Vercel, jangan lupa <span className="font-semibold text-navy-950">Redeploy</span> agar nilai baru terbaca.
        </p>
      </div>
    </div>
  );
}

