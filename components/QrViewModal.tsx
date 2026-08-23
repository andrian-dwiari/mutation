"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import QRCode from "qrcode";

interface QrViewModalProps {
  tipe: "alat" | "ruangan" | "petugas";
  kode: string;
  nama: string;
  sub: string;
  onClose: () => void;
}

const TIPE_LABEL: Record<QrViewModalProps["tipe"], string> = {
  alat: "Alat",
  ruangan: "Ruangan",
  petugas: "Petugas",
};

export default function QrViewModal({ tipe, kode, nama, sub, onClose }: QrViewModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const payload = JSON.stringify({ tipe, kode, nama });

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function handleDownload() {
    setDownloading(true);
    try {
      const dataUrl = await QRCode.toDataURL(payload, {
        width: 800,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      const link = document.createElement("a");
      const safeFileName = `${tipe}-${kode}`.replace(/[^a-z0-9-]+/gi, "_");
      link.href = dataUrl;
      link.download = `${safeFileName}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopyPayload() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
    } catch {
      // clipboard unavailable — silently ignore
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[94vh] overflow-y-auto scrollbar-thin bg-surface border border-border rounded-2xl shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-border">
          <div className="min-w-0 pr-2">
            <p className="font-bold text-navy-950 text-sm">Pratinjau QR {TIPE_LABEL[tipe]}</p>
            <p className="text-xs text-muted mt-0.5">Arahkan kamera perangkat lain ke sini untuk uji coba</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="h-11 w-11 shrink-0 flex items-center justify-center rounded-lg text-muted hover:bg-background transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 sm:p-6 flex flex-col items-center">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-border shadow-card">
            <QRCodeSVG value={payload} size={220} fgColor="#0f172a" />
          </div>

          <div className="text-center mt-4">
            <p className="font-bold text-navy-950 text-base leading-tight break-words">{nama}</p>
            <p className="text-sm text-muted mt-0.5">{sub}</p>
            <p className="text-xs font-mono text-brand-dark mt-1.5">{kode}</p>
          </div>

          <div className="w-full flex flex-col sm:flex-row gap-2.5 mt-6">
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-4 rounded-lg bg-brand hover:bg-brand-dark disabled:opacity-70 text-white text-sm font-semibold transition-colors"
            >
              {downloading ? (
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
              )}
              {downloading ? "Menyiapkan..." : "Unduh PNG"}
            </button>
            <button
              onClick={handleCopyPayload}
              className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-4 rounded-lg border border-border text-navy-950 hover:bg-background text-sm font-semibold transition-colors"
            >
              {copied ? (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  Tersalin
                </>
              ) : (
                "Salin Kode"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
