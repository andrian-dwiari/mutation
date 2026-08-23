"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

interface QrScannerModalProps {
  title: string;
  subtitle: string;
  onDetected: (text: string) => void;
  onClose: () => void;
}

type CamState = "starting" | "scanning" | "denied" | "unsupported" | "not-found" | "error";

export default function QrScannerModal({
  title,
  subtitle,
  onDetected,
  onClose,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectedRef = useRef(false);

  const [state, setState] = useState<CamState>("starting");
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    detectedRef.current = false;
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startCamera() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState("scanning");
      rafRef.current = requestAnimationFrame(tick);
    } catch (err: any) {
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setState("denied");
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        setState("not-found");
      } else {
        setState("error");
      }
    }
  }

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function tick() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || detectedRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        if (code && code.data) {
          detectedRef.current = true;
          stopCamera();
          onDetected(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    detectedRef.current = true;
    stopCamera();
    onDetected(manualCode.trim());
  }

  function handleClose() {
    stopCamera();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
      <div className="w-full max-w-md max-h-[94vh] bg-surface border border-border rounded-2xl shadow-elevated overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-border shrink-0">
          <div className="min-w-0 pr-2">
            <p className="font-bold text-navy-950 text-sm truncate">{title}</p>
            <p className="text-xs text-muted mt-0.5 truncate">{subtitle}</p>
          </div>
          <button
            onClick={handleClose}
            aria-label="Tutup pemindai"
            className="h-11 w-11 shrink-0 flex items-center justify-center rounded-lg text-muted hover:bg-background transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="relative flex-1 min-h-[200px] max-h-[62vh] sm:max-h-[60vh] aspect-square bg-navy-950 overflow-hidden">
          {state === "scanning" || state === "starting" ? (
            <>
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                muted
                playsInline
              />
              {state === "starting" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy-950">
                  <div className="h-10 w-10 rounded-full border-4 border-white/20 border-t-brand-cyan animate-spin" />
                  <p className="text-white text-xs font-medium">Mengaktifkan kamera...</p>
                </div>
              )}
              {state === "scanning" && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="relative h-44 w-44 sm:h-56 sm:w-56">
                    <span className="absolute -top-0.5 -left-0.5 h-8 w-8 border-t-4 border-l-4 border-brand-cyan rounded-tl-lg" />
                    <span className="absolute -top-0.5 -right-0.5 h-8 w-8 border-t-4 border-r-4 border-brand-cyan rounded-tr-lg" />
                    <span className="absolute -bottom-0.5 -left-0.5 h-8 w-8 border-b-4 border-l-4 border-brand-cyan rounded-bl-lg" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-8 w-8 border-b-4 border-r-4 border-brand-cyan rounded-br-lg" />
                    <div className="absolute left-0 right-0 h-0.5 bg-brand-cyan/90 shadow-[0_0_8px_2px_rgba(2,132,199,0.7)] animate-[scanline_1.8s_ease-in-out_infinite]" />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
              <span className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center text-amber-400 mb-1">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
              </span>
              <p className="text-white text-sm font-semibold">
                {state === "denied" && "Izin kamera ditolak"}
                {state === "not-found" && "Kamera tidak ditemukan"}
                {state === "unsupported" && "Kamera tidak didukung di perangkat ini"}
                {state === "error" && "Kamera tidak dapat diakses"}
              </p>
              <p className="text-slate-300 text-xs">
                Aktifkan izin kamera di browser, atau masukkan kode secara manual di bawah.
              </p>
            </div>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <form onSubmit={handleManualSubmit} className="p-3 sm:p-4 border-t border-border flex items-center gap-2 shrink-0">
          <input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Atau ketik kode manual, mis. AL-0001"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-lg border border-border bg-background text-sm text-navy-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          />
          <button
            type="submit"
            className="h-11 px-4 rounded-lg bg-brand hover:bg-brand-dark text-white text-sm font-semibold transition-colors shrink-0"
          >
            Gunakan
          </button>
        </form>
      </div>
    </div>
  );
}
