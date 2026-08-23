import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { Alat, Mutasi, Petugas, Ruangan, StatusAlat } from "./types";

export { isSupabaseConfigured };

/** Parses a scanned QR payload. Accepts the JSON payload produced by the
 * generator page ({"tipe":"alat","kode":"AL-0001","nama":"..."}) or a
 * plain kode string typed/scanned manually (e.g. "AL-0001"). */
export function parseScanPayload(
  raw: string
): { tipe?: string; kode?: string; nama?: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && "kode" in parsed) {
      return parsed as { tipe?: string; kode?: string; nama?: string };
    }
  } catch {
    // not JSON — treat the raw text as a kode
  }
  return { kode: trimmed };
}

/* ---------- Row <-> App type mappers ---------- */
function rowToAlat(r: any): Alat {
  return {
    id: r.id,
    kode: r.kode,
    nama: r.nama,
    kategori: r.kategori,
    status: r.status as StatusAlat,
    lokasiSaatIni: r.lokasi_saat_ini,
    tanggalDitambahkan: r.tanggal_ditambahkan,
  };
}
function rowToRuangan(r: any): Ruangan {
  return { id: r.id, kode: r.kode, nama: r.nama, gedung: r.gedung };
}
function rowToPetugas(r: any): Petugas {
  return { id: r.id, kode: r.kode, nama: r.nama, jabatan: r.jabatan };
}
function rowToMutasi(r: any): Mutasi {
  return {
    id: r.id,
    alatId: r.alat_id,
    alatNama: r.alat_nama,
    alatKode: r.alat_kode,
    petugasId: r.petugas_id,
    petugasNama: r.petugas_nama,
    lokasiAsal: r.lokasi_asal,
    lokasiTujuan: r.lokasi_tujuan,
    waktu: r.waktu,
    status: r.status,
    keterangan: r.keterangan,
  };
}

/* ---------- Alat ---------- */
export async function getAlatList(): Promise<Alat[]> {
  const { data, error } = await supabase
    .from("alat")
    .select("*")
    .order("tanggal_ditambahkan", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToAlat);
}

export async function addAlat(input: {
  kode: string;
  nama: string;
  kategori: string;
  lokasiSaatIni: string;
}): Promise<Alat> {
  const { data, error } = await supabase
    .from("alat")
    .insert({
      kode: input.kode,
      nama: input.nama,
      kategori: input.kategori,
      status: "Tersedia",
      lokasi_saat_ini: input.lokasiSaatIni,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToAlat(data);
}

export async function updateAlat(id: string, patch: Partial<Alat>): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (patch.lokasiSaatIni !== undefined) payload.lokasi_saat_ini = patch.lokasiSaatIni;
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.nama !== undefined) payload.nama = patch.nama;
  if (patch.kategori !== undefined) payload.kategori = patch.kategori;
  const { error } = await supabase.from("alat").update(payload).eq("id", id);
  if (error) throw error;
}

/* ---------- Ruangan ---------- */
export async function getRuanganList(): Promise<Ruangan[]> {
  const { data, error } = await supabase.from("ruangan").select("*").order("kode");
  if (error) throw error;
  return (data ?? []).map(rowToRuangan);
}

export async function addRuangan(input: {
  kode: string;
  nama: string;
  gedung: string;
}): Promise<Ruangan> {
  const { data, error } = await supabase
    .from("ruangan")
    .insert({ kode: input.kode, nama: input.nama, gedung: input.gedung })
    .select()
    .single();
  if (error) throw error;
  return rowToRuangan(data);
}

/* ---------- Petugas ---------- */
export async function getPetugasList(): Promise<Petugas[]> {
  const { data, error } = await supabase.from("petugas").select("*").order("kode");
  if (error) throw error;
  return (data ?? []).map(rowToPetugas);
}

export async function addPetugas(input: {
  kode: string;
  nama: string;
  jabatan: string;
}): Promise<Petugas> {
  const { data, error } = await supabase
    .from("petugas")
    .insert({ kode: input.kode, nama: input.nama, jabatan: input.jabatan })
    .select()
    .single();
  if (error) throw error;
  return rowToPetugas(data);
}

/* ---------- Mutasi ---------- */
export async function getMutasiList(): Promise<Mutasi[]> {
  const { data, error } = await supabase
    .from("mutasi")
    .select("*")
    .order("waktu", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map(rowToMutasi);
}

export async function addMutasi(input: {
  alatId: string;
  alatNama: string;
  alatKode: string;
  petugasId: string;
  petugasNama: string;
  lokasiAsal: string;
  lokasiTujuan: string;
  status: Mutasi["status"];
  keterangan: string;
}): Promise<Mutasi> {
  const { data, error } = await supabase
    .from("mutasi")
    .insert({
      alat_id: input.alatId,
      alat_nama: input.alatNama,
      alat_kode: input.alatKode,
      petugas_id: input.petugasId,
      petugas_nama: input.petugasNama,
      lokasi_asal: input.lokasiAsal,
      lokasi_tujuan: input.lokasiTujuan,
      status: input.status,
      keterangan: input.keterangan,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToMutasi(data);
}

/* ---------- Kode generator (hitung total baris + 1) ---------- */
export async function nextKode(
  tipe: "alat" | "ruangan" | "petugas"
): Promise<string> {
  const table = tipe === "alat" ? "alat" : tipe === "ruangan" ? "ruangan" : "petugas";
  const prefix = tipe === "alat" ? "AL" : tipe === "ruangan" ? "R" : "PT";
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  const n = (count ?? 0) + 1;
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

/* ---------- Realtime subscriptions ---------- */
/** Subscribes to INSERT/UPDATE on the given tables and calls onChange
 * whenever any of them change, so other devices' Dashboard/Scanner stay
 * in sync without a manual refresh. Returns an unsubscribe function. */
export function subscribeToChanges(
  tables: Array<"alat" | "ruangan" | "petugas" | "mutasi">,
  onChange: () => void
): () => void {
  if (!isSupabaseConfigured) return () => {};

  const channel = supabase.channel(`realtime-${tables.join("-")}-${Math.random().toString(36).slice(2)}`);

  tables.forEach((table) => {
    channel.on(
      "postgres_changes" as any,
      { event: "*", schema: "public", table },
      () => onChange()
    );
  });

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
