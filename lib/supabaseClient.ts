import { createClient } from "@supabase/supabase-js";

// .trim() guards against a common copy-paste mistake: a trailing space or
// newline accidentally included when pasting the value into Vercel's
// Environment Variables field, which otherwise breaks every request with a
// cryptic "Invalid path specified in request URL" error.
const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** True only for the actual API endpoint (https://<ref>.supabase.co), not
 * the dashboard site (supabase.com) or any other https URL. A common mistake
 * is pasting the browser address-bar URL of the Supabase dashboard project
 * page instead of the "Project URL" shown under Settings -> API. */
function isValidSupabaseUrl(url: string): boolean {
  const parsed = parseUrl(url);
  if (!parsed || parsed.protocol !== "https:") return false;
  return /\.supabase\.(co|in)$/i.test(parsed.hostname);
}

function isDashboardUrl(url: string): boolean {
  const parsed = parseUrl(url);
  if (!parsed) return false;
  return /(^|\.)supabase\.com$/i.test(parsed.hostname);
}

export const isSupabaseConfigured =
  Boolean(supabaseUrl && supabaseAnonKey) && isValidSupabaseUrl(supabaseUrl);

/** Set when env vars are present but malformed, so the UI can show a more
 * specific hint than a generic fetch failure. */
export const supabaseConfigError = (() => {
  if (!supabaseUrl && !supabaseAnonKey) return null;
  if (isSupabaseConfigured) return null;

  if (!supabaseUrl) {
    return "NEXT_PUBLIC_SUPABASE_URL belum diisi.";
  }
  if (isDashboardUrl(supabaseUrl)) {
    return `NEXT_PUBLIC_SUPABASE_URL saat ini berisi link dashboard Supabase ("${supabaseUrl}"), bukan Project URL API. Buka Settings → API di dashboard Supabase, salin nilai "Project URL" (formatnya https://xxxxxxxxxxxx.supabase.co), lalu ganti nilai environment variable-nya.`;
  }
  if (!isValidSupabaseUrl(supabaseUrl)) {
    return `NEXT_PUBLIC_SUPABASE_URL tidak valid: "${supabaseUrl}". Harus berformat https://xxxxxxxxxxxx.supabase.co`;
  }
  if (!supabaseAnonKey) {
    return "NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi.";
  }
  return "Konfigurasi Supabase belum lengkap.";
})();

// A dummy fallback prevents createClient() from throwing at import time when
// env vars are not yet set (e.g. first local run before .env.local exists).
// isSupabaseConfigured should be checked before any real query is made.
export const supabase = createClient(
  isValidSupabaseUrl(supabaseUrl) ? supabaseUrl : "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key"
);


