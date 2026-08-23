"use client";

import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  addAlat,
  addPetugas,
  addRuangan,
  getAlatList,
  getPetugasList,
  getRuanganList,
  isSupabaseConfigured,
  nextKode,
  subscribeToChanges,
} from "@/lib/db";
import { Alat, Petugas, Ruangan } from "@/lib/types";
import ConfigWarning from "@/components/ConfigWarning";
import QrViewModal from "@/components/QrViewModal";
import Pagination from "@/components/Pagination";

type EntityType = "alat" | "ruangan" | "petugas";
type SortKey = "nama" | "kode";

const PAGE_SIZE = 10;

const TABS: { key: EntityType; label: string }[] = [
  { key: "alat", label: "Alat" },
  { key: "ruangan", label: "Ruangan" },
  { key: "petugas", label: "Petugas" },
];

export default function GeneratePage() {
  const [tab, setTab] = useState<EntityType>("alat");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [alatList, setAlatList] = useState<Alat[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [petugasList, setPetugasList] = useState<Petugas[]>([]);
  const [kode, setKode] = useState("...");

  // form state
  const [namaAlat, setNamaAlat] = useState("");
  const [kategoriAlat, setKategoriAlat] = useState("");
  const [lokasiAlat, setLokasiAlat] = useState("");

  const [namaRuangan, setNamaRuangan] = useState("");
  const [gedungRuangan, setGedungRuangan] = useState("");

  const [namaPetugas, setNamaPetugas] = useState("");
  const [jabatanPetugas, setJabatanPetugas] = useState("");

  const [printItem, setPrintItem] = useState<{
    kode: string;
    nama: string;
    sub: string;
    payload: string;
  } | null>(null);

  const [viewItem, setViewItem] = useState<{
    tipe: EntityType;
    kode: string;
    nama: string;
    sub: string;
  } | null>(null);

  // Daftar Tersimpan — sort & pagination
  const [sortKey, setSortKey] = useState<SortKey>("nama");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [listPage, setListPage] = useState(1);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    refresh();
    const unsubscribe = subscribeToChanges(["alat", "ruangan", "petugas"], refresh);
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    nextKode(tab)
      .then(setKode)
      .catch(() => setKode("—"));
  }, [tab, alatList.length, ruanganList.length, petugasList.length]);

  async function refresh() {
    try {
      const [alat, ruangan, petugas] = await Promise.all([
        getAlatList(),
        getRuanganList(),
        getPetugasList(),
      ]);
      setAlatList(alat);
      setRuanganList(ruangan);
      setPetugasList(petugas);
    } catch {
      // handled visually by ConfigWarning / toast on submit
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  const previewLabel = useMemo(() => {
    if (tab === "alat") return namaAlat || "Nama Alat";
    if (tab === "ruangan") return namaRuangan || "Nama Ruangan";
    return namaPetugas || "Nama Petugas";
  }, [tab, namaAlat, namaRuangan, namaPetugas]);

  const previewSub = useMemo(() => {
    if (tab === "alat") return kategoriAlat || "Kategori alat";
    if (tab === "ruangan") return gedungRuangan || "Nama gedung";
    return jabatanPetugas || "Jabatan";
  }, [tab, kategoriAlat, gedungRuangan, jabatanPetugas]);

  const previewPayload = useMemo(() => {
    return JSON.stringify({ tipe: tab, kode, nama: previewLabel });
  }, [tab, kode, previewLabel]);

  function resetForm() {
    setNamaAlat("");
    setKategoriAlat("");
    setLokasiAlat("");
    setNamaRuangan("");
    setGedungRuangan("");
    setNamaPetugas("");
    setJabatanPetugas("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!isSupabaseConfigured) {
      showToast("Database belum terhubung. Lihat petunjuk konfigurasi di atas.");
      return;
    }

    setLoading(true);
    try {
      const kodeBaru = await nextKode(tab);

      if (tab === "alat") {
        if (!namaAlat.trim() || !kategoriAlat.trim() || !lokasiAlat.trim()) {
          showToast("Lengkapi semua kolom Alat terlebih dahulu.");
          setLoading(false);
          return;
        }
        await addAlat({
          kode: kodeBaru,
          nama: namaAlat.trim(),
          kategori: kategoriAlat.trim(),
          lokasiSaatIni: lokasiAlat.trim(),
        });
      } else if (tab === "ruangan") {
        if (!namaRuangan.trim() || !gedungRuangan.trim()) {
          showToast("Lengkapi semua kolom Ruangan terlebih dahulu.");
          setLoading(false);
          return;
        }
        await addRuangan({
          kode: kodeBaru,
          nama: namaRuangan.trim(),
          gedung: gedungRuangan.trim(),
        });
      } else {
        if (!namaPetugas.trim() || !jabatanPetugas.trim()) {
          showToast("Lengkapi semua kolom Petugas terlebih dahulu.");
          setLoading(false);
          return;
        }
        await addPetugas({
          kode: kodeBaru,
          nama: namaPetugas.trim(),
          jabatan: jabatanPetugas.trim(),
        });
      }

      await refresh();
      resetForm();
      showToast("Data berhasil disimpan ke database bersama.");
    } catch (err: any) {
      showToast(err?.message ?? "Gagal menyimpan data. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function handlePrint(kodeItem: string, nama: string, sub: string, tipe: EntityType) {
    setPrintItem({
      kode: kodeItem,
      nama,
      sub,
      payload: JSON.stringify({ tipe, kode: kodeItem, nama }),
    });
    setTimeout(() => window.print(), 150);
  }

  const currentList: { kode: string; nama: string; sub: string }[] =
    tab === "alat"
      ? alatList.map((a) => ({ kode: a.kode, nama: a.nama, sub: a.kategori }))
      : tab === "ruangan"
      ? ruanganList.map((r) => ({ kode: r.kode, nama: r.nama, sub: r.gedung }))
      : petugasList.map((p) => ({ kode: p.kode, nama: p.nama, sub: p.jabatan }));

  const sortedList = useMemo(() => {
    const arr = [...currentList];
    arr.sort((a, b) => {
      const cmp = a[sortKey].localeCompare(b[sortKey], "id");
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [currentList, sortKey, sortDir]);

  const pagedList = useMemo(() => {
    const start = (listPage - 1) * PAGE_SIZE;
    return sortedList.slice(start, start + PAGE_SIZE);
  }, [sortedList, listPage]);

  useEffect(() => {
    setListPage(1);
  }, [tab, sortKey, sortDir]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="no-print">
        {!isSupabaseConfigured && <ConfigWarning />}

        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-950">
            Generator & Form Input QR Code
          </h1>
          <p className="text-sm sm:text-base text-muted mt-1">
            Tambahkan data baru dan cetak label QR Code siap tempel. Tersimpan ke database bersama — langsung terlihat di semua perangkat.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 bg-surface border border-border rounded-xl p-1.5 w-full sm:w-fit shadow-card overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`h-11 px-5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                tab === t.key
                  ? "bg-brand text-white shadow-card"
                  : "text-muted hover:bg-background"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Form */}
          <div className="lg:col-span-3 bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6">
            <h2 className="font-bold text-navy-950 mb-1">Formulir {TABS.find((t) => t.key === tab)?.label}</h2>
            <p className="text-xs text-muted mb-5">Kode otomatis: <span className="font-semibold text-brand-dark">{kode}</span></p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === "alat" && (
                <>
                  <Field label="Nama Alat">
                    <input
                      value={namaAlat}
                      onChange={(e) => setNamaAlat(e.target.value)}
                      placeholder="Contoh: Proyektor Epson EB-X41"
                      className="input-field"
                    />
                  </Field>
                  <Field label="Kategori">
                    <input
                      value={kategoriAlat}
                      onChange={(e) => setKategoriAlat(e.target.value)}
                      placeholder="Contoh: Perangkat Presentasi"
                      className="input-field"
                    />
                  </Field>
                  <Field label="Lokasi Awal">
                    <input
                      value={lokasiAlat}
                      onChange={(e) => setLokasiAlat(e.target.value)}
                      placeholder="Contoh: Gudang Peralatan"
                      className="input-field"
                    />
                  </Field>
                </>
              )}

              {tab === "ruangan" && (
                <>
                  <Field label="Nama Ruangan">
                    <input
                      value={namaRuangan}
                      onChange={(e) => setNamaRuangan(e.target.value)}
                      placeholder="Contoh: Ruang Rapat Utama"
                      className="input-field"
                    />
                  </Field>
                  <Field label="Gedung">
                    <input
                      value={gedungRuangan}
                      onChange={(e) => setGedungRuangan(e.target.value)}
                      placeholder="Contoh: Gedung A"
                      className="input-field"
                    />
                  </Field>
                </>
              )}

              {tab === "petugas" && (
                <>
                  <Field label="Nama Petugas">
                    <input
                      value={namaPetugas}
                      onChange={(e) => setNamaPetugas(e.target.value)}
                      placeholder="Contoh: Andi Saputra"
                      className="input-field"
                    />
                  </Field>
                  <Field label="Jabatan">
                    <input
                      value={jabatanPetugas}
                      onChange={(e) => setJabatanPetugas(e.target.value)}
                      placeholder="Contoh: Teknisi Senior"
                      className="input-field"
                    />
                  </Field>
                </>
              )}

              {loading && (
                <div className="h-1.5 w-full bg-background rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-brand to-brand-cyan animate-progressBar" />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-brand hover:bg-brand-dark disabled:opacity-70 text-white font-semibold text-sm transition-colors shadow-card flex items-center justify-center gap-2"
              >
                {loading ? "Menyimpan..." : "Simpan Data"}
              </button>
            </form>
          </div>

          {/* Live QR preview */}
          <div className="lg:col-span-2 bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 flex flex-col items-center">
            <h2 className="font-bold text-navy-950 self-start mb-4">Pratinjau Label QR</h2>
            <div className="w-full max-w-[260px] border-2 border-dashed border-border rounded-2xl p-5 flex flex-col items-center gap-3 bg-background">
              <div className="bg-white p-3 rounded-xl shadow-card">
                <QRCodeSVG value={previewPayload} size={150} fgColor="#0f172a" />
              </div>
              <div className="text-center">
                <p className="font-bold text-navy-950 text-sm leading-tight">{previewLabel}</p>
                <p className="text-xs text-muted mt-0.5">{previewSub}</p>
                <p className="text-[11px] font-mono text-brand-dark mt-1">{kode}</p>
              </div>
            </div>
            <p className="text-xs text-muted mt-4 text-center">
              Pratinjau diperbarui secara otomatis sesuai isian formulir.
            </p>
          </div>
        </div>

        {/* List with QR thumbnails */}
        <div className="mt-6 bg-surface border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-bold text-navy-950">
                Daftar {TABS.find((t) => t.key === tab)?.label} Tersimpan
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Klik "Lihat QR" untuk mencoba pindai langsung dari layar, atau unduh sebagai gambar.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs shrink-0">
              <span className="text-muted shrink-0">Urutkan:</span>
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                className="h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="nama">Nama</option>
                <option value="kode">Kode</option>
              </select>
              <button
                onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                aria-label="Balik urutan"
                className="h-9 w-9 flex items-center justify-center rounded-lg border border-border text-navy-950 hover:bg-background transition-colors shrink-0"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`transition-transform ${sortDir === "asc" ? "rotate-180" : ""}`}
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </div>
          </div>
          <div className="max-h-[560px] overflow-y-auto scrollbar-thin p-4 sm:p-5">
            {pagedList.length === 0 ? (
              <p className="py-10 text-center text-muted text-sm">Belum ada data tersimpan.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pagedList.map((item) => (
                  <div
                    key={item.kode}
                    className="flex items-center gap-3 p-3.5 rounded-xl border border-border hover:border-brand/50 transition-colors"
                  >
                    <button
                      onClick={() => setViewItem({ tipe: tab, kode: item.kode, nama: item.nama, sub: item.sub })}
                      className="shrink-0 bg-white p-1.5 rounded-lg border border-border hover:border-brand transition-colors"
                      aria-label={`Lihat QR ${item.nama}`}
                    >
                      <QRCodeSVG value={JSON.stringify({ tipe: tab, kode: item.kode, nama: item.nama })} size={52} fgColor="#0f172a" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-navy-950 text-sm truncate">{item.nama}</p>
                      <p className="text-xs text-muted mt-0.5 truncate">
                        {item.kode} &middot; {item.sub}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <button
                          onClick={() => setViewItem({ tipe: tab, kode: item.kode, nama: item.nama, sub: item.sub })}
                          className="text-xs font-semibold text-brand-dark hover:underline"
                        >
                          Lihat QR
                        </button>
                        <button
                          onClick={() => handlePrint(item.kode, item.nama, item.sub, tab)}
                          className="text-xs font-semibold text-muted hover:text-navy-950 hover:underline"
                        >
                          Cetak
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Pagination
            page={listPage}
            totalItems={sortedList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setListPage}
          />
        </div>
      </div>

      {viewItem && (
        <QrViewModal
          tipe={viewItem.tipe}
          kode={viewItem.kode}
          nama={viewItem.nama}
          sub={viewItem.sub}
          onClose={() => setViewItem(null)}
        />
      )}

      {/* Print-only area */}
      {printItem && (
        <div id="print-area" className="hidden print:flex flex-col items-center justify-center gap-3 py-10">
          <div className="bg-white p-4 rounded-xl">
            <QRCodeSVG value={printItem.payload} size={200} fgColor="#0f172a" />
          </div>
          <p className="font-bold text-lg">{printItem.nama}</p>
          <p className="text-sm text-slate-600">{printItem.sub}</p>
          <p className="text-sm font-mono">{printItem.kode}</p>
        </div>
      )}

      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-navy-950 text-white text-sm font-medium px-5 py-3 rounded-xl shadow-elevated animate-fadeIn">
          {toast}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-navy-950 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
