"use client";

import { useEffect, useMemo, useState } from "react";
import { Alat, Mutasi, Petugas, Ruangan } from "@/lib/types";
import {
  addMutasi,
  getAlatList,
  getPetugasList,
  getRuanganList,
  isSupabaseConfigured,
  parseScanPayload,
  subscribeToChanges,
  updateAlat,
} from "@/lib/db";
import {
  clearTerminalRuangan,
  getTerminalRuangan,
  setTerminalRuangan,
} from "@/lib/terminal";
import QrScannerModal from "@/components/QrScannerModal";
import ConfigWarning from "@/components/ConfigWarning";

type Step = 1 | 2;
type ScanTarget = "petugas" | "alat" | "setup-ruangan" | null;

export default function ScannerPage() {
  const [petugasList, setPetugasList] = useState<Petugas[]>([]);
  const [alatList, setAlatList] = useState<Alat[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);

  const [terminalRuangan, setTerminalRuanganState] = useState<Ruangan | null>(null);
  const [terminalReady, setTerminalReady] = useState(false);
  const [queryRuanganSetup, setQueryRuanganSetup] = useState("");

  const [step, setStep] = useState<Step>(1);
  const [selectedPetugas, setSelectedPetugas] = useState<Petugas | null>(null);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Mutasi | null>(null);
  const [queryAlat, setQueryAlat] = useState("");
  const [scanTarget, setScanTarget] = useState<ScanTarget>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    setTerminalRuanganState(getTerminalRuangan());
    setTerminalReady(true);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    refresh();
    const unsubscribe = subscribeToChanges(["alat", "ruangan", "petugas"], refresh);
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refresh() {
    try {
      const [petugas, alat, ruangan] = await Promise.all([
        getPetugasList(),
        getAlatList(),
        getRuanganList(),
      ]);
      setPetugasList(petugas);
      setAlatList(alat);
      setRuanganList(ruangan);
    } catch {
      // surfaced via ConfigWarning / scanError already
    }
  }

  useEffect(() => {
    if (!processing) return;
    setProgress(0);
    const start = Date.now();
    const duration = 1300;
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(interval);
      }
    }, 40);
    return () => clearInterval(interval);
  }, [processing]);

  useEffect(() => {
    if (!scanError) return;
    const t = setTimeout(() => setScanError(null), 3200);
    return () => clearTimeout(t);
  }, [scanError]);

  const filteredAlat = useMemo(() => {
    const q = queryAlat.trim().toLowerCase();
    return alatList.filter(
      (a) =>
        !q || a.nama.toLowerCase().includes(q) || a.kode.toLowerCase().includes(q)
    );
  }, [alatList, queryAlat]);

  const filteredRuanganSetup = useMemo(() => {
    const q = queryRuanganSetup.trim().toLowerCase();
    return ruanganList.filter(
      (r) =>
        !q || r.nama.toLowerCase().includes(q) || r.kode.toLowerCase().includes(q)
    );
  }, [ruanganList, queryRuanganSetup]);

  function konfirmasiRuanganTerminal(r: Ruangan) {
    setTerminalRuangan(r);
    setTerminalRuanganState(r);
    setScanTarget(null);
  }

  function gantiRuanganTerminal() {
    clearTerminalRuangan();
    setTerminalRuanganState(null);
    setStep(1);
    setSelectedPetugas(null);
    setResult(null);
  }

  function pilihPetugas(p: Petugas) {
    setSelectedPetugas(p);
    setStep(2);
  }

  function pilihAlat(a: Alat) {
    if (!selectedPetugas || !terminalRuangan) return;
    catatMutasi(selectedPetugas, a, terminalRuangan.nama);
  }

  function handleQrDetected(raw: string) {
    const parsed = parseScanPayload(raw);
    const kode = parsed?.kode?.trim().toLowerCase();

    if (scanTarget === "setup-ruangan") {
      const found = ruanganList.find((r) => r.kode.toLowerCase() === kode);
      if (found) {
        konfirmasiRuanganTerminal(found);
      } else {
        setScanError(
          `Kode "${parsed?.kode ?? raw}" tidak cocok dengan ruangan manapun. Pastikan data ruangan sudah tersimpan di database bersama.`
        );
      }
      return;
    }

    if (scanTarget === "petugas") {
      const found = petugasList.find((p) => p.kode.toLowerCase() === kode);
      if (found) {
        setScanTarget(null);
        pilihPetugas(found);
      } else {
        setScanError(
          `Kode "${parsed?.kode ?? raw}" tidak cocok dengan petugas manapun. Pastikan data sudah tersimpan di database bersama.`
        );
      }
    } else if (scanTarget === "alat") {
      const found = alatList.find((a) => a.kode.toLowerCase() === kode);
      if (found) {
        setScanTarget(null);
        pilihAlat(found);
      } else {
        setScanError(
          `Kode "${parsed?.kode ?? raw}" tidak cocok dengan alat manapun. Pastikan data sudah tersimpan di database bersama.`
        );
      }
    }
  }

  async function catatMutasi(petugas: Petugas, alat: Alat, tujuanNama: string) {
    setProcessing(true);

    try {
      const lokasiAsal = alat.lokasiSaatIni;
      const sameLocation = lokasiAsal.trim().toLowerCase() === tujuanNama.trim().toLowerCase();

      const keterangan = sameLocation
        ? "Alat sudah berada di lokasi tersebut sebelumnya."
        : "Perpindahan lokasi tercatat dengan sukses.";
      const status = sameLocation ? "Peringatan" : "Sukses";

      if (!sameLocation) {
        await updateAlat(alat.id, { lokasiSaatIni: tujuanNama.trim(), status: "Digunakan" });
      }

      const mutasi = await addMutasi({
        alatId: alat.id,
        alatNama: alat.nama,
        alatKode: alat.kode,
        petugasId: petugas.id,
        petugasNama: petugas.nama,
        lokasiAsal,
        lokasiTujuan: tujuanNama.trim(),
        status,
        keterangan,
      });

      await refresh();
      setResult(mutasi);
    } catch (err: any) {
      setScanError(err?.message ?? "Gagal menyimpan mutasi ke database.");
    } finally {
      setProcessing(false);
    }
  }

  function mulaiLagi() {
    setStep(1);
    setSelectedPetugas(null);
    setResult(null);
    setQueryAlat("");
  }

  const scanButtonLabel = "Pindai dengan Kamera";
  const scanIcon = (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </svg>
  );

  // Wait for localStorage read before deciding which screen to show, to avoid a flash.
  if (!terminalReady) {
    return <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16" />;
  }

  // ---------- Terminal room setup screen (first run on this device) ----------
  if (!terminalRuangan) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {!isSupabaseConfigured && <ConfigWarning />}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-950">
            Konfigurasi Terminal
          </h1>
          <p className="text-sm sm:text-base text-muted mt-1">
            Tetapkan ruangan tempat terminal ini berada. Cukup dilakukan sekali per perangkat — setelah itu setiap mutasi otomatis tercatat menuju ruangan ini.
          </p>
        </div>

        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1">
            <h2 className="font-bold text-navy-950">Pindai QR Ruangan Ini</h2>
            <button
              onClick={() => setScanTarget("setup-ruangan")}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-sm font-semibold transition-colors shrink-0"
            >
              {scanIcon}
              {scanButtonLabel}
            </button>
          </div>
          <p className="text-sm text-muted mb-5">
            Pindai label QR ruangan yang ditempel di lokasi ini, atau pilih langsung dari daftar di bawah.
          </p>

          <input
            type="text"
            value={queryRuanganSetup}
            onChange={(e) => setQueryRuanganSetup(e.target.value)}
            placeholder="Cari nama atau kode ruangan..."
            className="input-field mb-4"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto scrollbar-thin pr-1">
            {filteredRuanganSetup.length === 0 && (
              <p className="col-span-full text-center text-muted text-sm py-8">Ruangan tidak ditemukan.</p>
            )}
            {filteredRuanganSetup.map((r) => (
              <button
                key={r.id}
                onClick={() => konfirmasiRuanganTerminal(r)}
                className="flex items-center gap-3 h-16 px-4 rounded-xl border border-border hover:border-brand hover:bg-blue-50/40 transition-colors text-left"
              >
                <span className="h-11 w-11 shrink-0 rounded-lg bg-amber-50 border border-amber-100 text-warning flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2C8 2 5 5 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-navy-950 text-sm truncate">{r.nama}</span>
                  <span className="block text-xs text-muted">{r.kode} &middot; {r.gedung}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {scanTarget === "setup-ruangan" && (
          <QrScannerModal
            title="Pindai QR Ruangan"
            subtitle="Arahkan kamera ke label QR ruangan tempat terminal ini berada"
            onDetected={handleQrDetected}
            onClose={() => setScanTarget(null)}
          />
        )}

        {scanError && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[75] bg-warning text-white text-sm font-medium px-5 py-3 rounded-xl shadow-elevated animate-fadeIn max-w-[90vw] text-center">
            {scanError}
          </div>
        )}
      </div>
    );
  }

  // ---------- Main scan flow: Petugas -> Alat -> auto-record ----------
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {!isSupabaseConfigured && <ConfigWarning />}

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-950">
            Terminal Stasioner Scanner
          </h1>
          <p className="text-sm sm:text-base text-muted mt-1">
            Pindai QR Petugas, lalu QR Alat — mutasi otomatis tercatat ke ruangan ini.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 py-2 px-3.5 rounded-xl bg-white border border-border shadow-card shrink-0 max-w-full">
          <span className="h-7 w-7 rounded-lg bg-amber-50 border border-amber-100 text-warning flex items-center justify-center shrink-0">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2C8 2 5 5 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" />
            </svg>
          </span>
          <span className="text-xs min-w-0">
            <span className="block text-muted leading-none">Ruangan Terminal</span>
            <span className="block font-bold text-navy-950 leading-tight mt-0.5 truncate max-w-[140px] sm:max-w-[200px]">{terminalRuangan.nama}</span>
          </span>
          <button
            onClick={gantiRuanganTerminal}
            className="ml-1 text-[11px] font-semibold text-brand-dark hover:underline whitespace-nowrap shrink-0"
          >
            Ganti
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2 mb-2">
        {[1, 2].map((s, i) => (
          <div key={s} className="flex items-center flex-1 last:flex-none">
            <div
              className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors ${
                step >= s
                  ? "bg-brand border-brand text-white"
                  : "bg-surface border-border text-muted"
              }`}
            >
              {s}
            </div>
            {i < 1 && (
              <div
                className={`h-0.5 flex-1 mx-2 rounded-full transition-colors ${
                  step > s ? "bg-brand" : "bg-border"
                }`}
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs font-semibold text-muted mb-8 px-1">
        <span className={step >= 1 ? "text-brand-dark" : ""}>Petugas</span>
        <span className={step >= 2 ? "text-brand-dark" : ""}>Alat</span>
      </div>

      {/* Step 1: pilih petugas */}
      {step === 1 && !result && (
        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1">
            <h2 className="font-bold text-navy-950">Langkah 1 — Pindai QR Petugas</h2>
            <button
              onClick={() => setScanTarget("petugas")}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-sm font-semibold transition-colors shrink-0"
            >
              {scanIcon}
              {scanButtonLabel}
            </button>
          </div>
          <p className="text-sm text-muted mb-5">
            Pindai QR Code kartu petugas, atau pilih langsung dari daftar di bawah.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {petugasList.map((p) => (
              <button
                key={p.id}
                onClick={() => pilihPetugas(p)}
                className="flex items-center gap-3 h-16 px-4 rounded-xl border border-border hover:border-brand hover:bg-blue-50/40 transition-colors text-left"
              >
                <span className="h-11 w-11 shrink-0 rounded-full bg-navy-950 text-white flex items-center justify-center font-bold text-sm">
                  {p.nama.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-navy-950 text-sm truncate">{p.nama}</span>
                  <span className="block text-xs text-muted">{p.kode} &middot; {p.jabatan}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 2: pilih alat -> langsung tercatat ke ruangan terminal */}
      {step === 2 && !result && (
        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1">
            <h2 className="font-bold text-navy-950">Langkah 2 — Pindai QR Alat</h2>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setStep(1)}
                className="text-xs font-semibold text-brand-dark hover:underline h-8"
              >
                Ganti Petugas
              </button>
              <button
                onClick={() => setScanTarget("alat")}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-sm font-semibold transition-colors"
              >
                {scanIcon}
                {scanButtonLabel}
              </button>
            </div>
          </div>
          <p className="text-sm text-muted mb-4">
            Petugas: <span className="font-semibold text-navy-950">{selectedPetugas?.nama}</span>
            {" — "}pindai QR Code label alat. Mutasi akan langsung tercatat menuju{" "}
            <span className="font-semibold text-navy-950">{terminalRuangan.nama}</span>.
          </p>
          <input
            type="text"
            value={queryAlat}
            onChange={(e) => setQueryAlat(e.target.value)}
            placeholder="Cari nama atau kode alat..."
            className="input-field mb-4"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto scrollbar-thin pr-1">
            {filteredAlat.length === 0 && (
              <p className="col-span-full text-center text-muted text-sm py-8">Alat tidak ditemukan.</p>
            )}
            {filteredAlat.map((a) => (
              <button
                key={a.id}
                onClick={() => pilihAlat(a)}
                className="flex items-center gap-3 h-16 px-4 rounded-xl border border-border hover:border-brand hover:bg-blue-50/40 transition-colors text-left"
              >
                <span className="h-11 w-11 shrink-0 rounded-lg bg-blue-50 border border-blue-100 text-brand-dark flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <path d="M14 17h7M17.5 14v7" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-navy-950 text-sm truncate">{a.nama}</span>
                  <span className="block text-xs text-muted">{a.kode} &middot; {a.lokasiSaatIni}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Result status card */}
      {result && (
        <div className="animate-fadeIn">
          <StatusCard mutasi={result} />
          <button
            onClick={mulaiLagi}
            className="mt-5 w-full h-12 rounded-lg bg-navy-950 hover:bg-navy-900 text-white font-semibold text-sm transition-colors shadow-card"
          >
            Mulai Pemindaian Baru
          </button>
        </div>
      )}

      {/* Top progress bar */}
      {processing && (
        <div className="fixed top-0 left-0 right-0 h-1 bg-transparent z-[60]">
          <div
            className="h-full bg-gradient-to-r from-brand to-brand-cyan transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Fullscreen loader overlay */}
      {processing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl shadow-elevated px-8 py-8 flex flex-col items-center gap-4 max-w-xs mx-4">
            <div className="h-14 w-14 rounded-full border-4 border-blue-100 border-t-brand animate-spin" />
            <div className="text-center">
              <p className="font-bold text-navy-950 text-sm">Memproses Mutasi Alat</p>
              <p className="text-xs text-muted mt-1">
                Menyimpan data perpindahan lokasi ke database bersama, mohon tunggu sebentar...
              </p>
            </div>
            <div className="w-full h-1.5 bg-background rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-brand to-brand-cyan transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Camera QR scanner modal */}
      {(scanTarget === "petugas" || scanTarget === "alat") && (
        <QrScannerModal
          title={scanTarget === "petugas" ? "Pindai QR Petugas" : "Pindai QR Alat"}
          subtitle={
            scanTarget === "petugas"
              ? "Arahkan kamera ke kartu QR petugas"
              : "Arahkan kamera ke label QR alat"
          }
          onDetected={handleQrDetected}
          onClose={() => setScanTarget(null)}
        />
      )}

      {/* Scan error toast */}
      {scanError && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[75] bg-warning text-white text-sm font-medium px-5 py-3 rounded-xl shadow-elevated animate-fadeIn max-w-[90vw] text-center">
          {scanError}
        </div>
      )}
    </div>
  );
}

function StatusCard({ mutasi }: { mutasi: Mutasi }) {
  const config = {
    Sukses: {
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      text: "text-success",
      title: "Mutasi Berhasil Dicatat",
      icon: (
        <path d="M20 6L9 17l-5-5" />
      ),
    },
    Peringatan: {
      bg: "bg-amber-50",
      border: "border-amber-200",
      text: "text-warning",
      title: "Peringatan: Lokasi Tidak Berubah",
      icon: <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />,
    },
    Informasi: {
      bg: "bg-blue-50",
      border: "border-blue-200",
      text: "text-brand-dark",
      title: "Informasi",
      icon: <path d="M12 16v-4m0-4h.01M22 12a10 10 0 11-20 0 10 10 0 0120 0z" />,
    },
  }[mutasi.status];

  return (
    <div className={`rounded-2xl border ${config.border} ${config.bg} p-6 shadow-card`}>
      <div className="flex items-start gap-4">
        <span className={`h-12 w-12 shrink-0 rounded-full bg-surface border ${config.border} flex items-center justify-center ${config.text}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {config.icon}
          </svg>
        </span>
        <div className="min-w-0">
          <p className={`font-bold ${config.text}`}>{config.title}</p>
          <p className="text-sm text-navy-950 mt-1">{mutasi.keterangan}</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted">Alat</p>
              <p className="font-semibold text-navy-950">{mutasi.alatNama}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Petugas</p>
              <p className="font-semibold text-navy-950">{mutasi.petugasNama}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Lokasi Asal</p>
              <p className="font-semibold text-navy-950">{mutasi.lokasiAsal}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Lokasi Tujuan</p>
              <p className="font-semibold text-navy-950">{mutasi.lokasiTujuan}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
