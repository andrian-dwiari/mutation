"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alat, Mutasi, StatusAlat } from "@/lib/types";
import {
  getAlatList,
  getMutasiList,
  getRuanganList,
  isSupabaseConfigured,
  subscribeToChanges,
} from "@/lib/db";
import ConfigWarning from "@/components/ConfigWarning";
import Pagination from "@/components/Pagination";

function formatWaktu(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelatif(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const menit = Math.floor(diffMs / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 30) return `${hari} hari lalu`;
  const bulan = Math.floor(hari / 30);
  if (bulan < 12) return `${bulan} bulan lalu`;
  const tahun = Math.floor(bulan / 12);
  return `${tahun} tahun lalu`;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear()
  );
}

const STATUS_STYLES: Record<StatusAlat, string> = {
  Tersedia: "bg-emerald-50 text-success border-emerald-200",
  Digunakan: "bg-blue-50 text-brand-dark border-blue-200",
  Perbaikan: "bg-amber-50 text-warning border-amber-200",
};

const STATUS_COLOR: Record<StatusAlat, string> = {
  Tersedia: "#16a34a",
  Digunakan: "#2563eb",
  Perbaikan: "#d97706",
};

const MUTASI_BADGE: Record<Mutasi["status"], string> = {
  Sukses: "bg-emerald-50 text-success border-emerald-200",
  Peringatan: "bg-amber-50 text-warning border-amber-200",
  Informasi: "bg-blue-50 text-brand-dark border-blue-200",
};

const CHART_TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 6px -1px rgba(15,23,42,0.08)",
  fontSize: 12,
  fontFamily: "inherit",
};

const PAGE_SIZE = 10;

type MutasiSortKey = "waktu" | "alatNama" | "petugasNama" | "lokasiTujuan" | "status";
type AlatSortKey = "nama" | "status" | "terakhir";
type SortDir = "asc" | "desc";

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 transition-transform ${active ? "text-brand-dark" : "text-slate-300"} ${
        active && dir === "asc" ? "rotate-180" : ""
      }`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function TopAlatTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div
      style={{ ...CHART_TOOLTIP_STYLE, backgroundColor: "#fff", padding: "10px 12px" }}
    >
      <p className="font-semibold text-navy-950 text-xs">{d.alat}</p>
      <p className="text-[11px] text-muted">{d.kode}</p>
      <p className="text-xs text-navy-950 mt-1.5">
        Dipindahkan <span className="font-semibold">{d.total}x</span>
      </p>
      <p className="text-xs text-muted mt-0.5">
        Paling sering oleh{" "}
        <span className="font-medium text-navy-950">{d.topPetugas}</span>{" "}
        {d.topCount > 0 && `(${d.topCount}x)`}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const [alatList, setAlatList] = useState<Alat[]>([]);
  const [mutasiList, setMutasiList] = useState<Mutasi[]>([]);
  const [lokasiAktif, setLokasiAktif] = useState<number>(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Semua" | StatusAlat>("Semua");
  const [loaded, setLoaded] = useState(false);
  const [live, setLive] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Riwayat Mutasi Alat — sort & pagination
  const [mutasiSortKey, setMutasiSortKey] = useState<MutasiSortKey>("waktu");
  const [mutasiSortDir, setMutasiSortDir] = useState<SortDir>("desc");
  const [mutasiPage, setMutasiPage] = useState(1);

  // Status Lokasi Alat — sort & pagination
  const [alatSortKey, setAlatSortKey] = useState<AlatSortKey>("nama");
  const [alatSortDir, setAlatSortDir] = useState<SortDir>("asc");
  const [alatPage, setAlatPage] = useState(1);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoaded(true);
      return;
    }
    refresh();
    const unsubscribe = subscribeToChanges(["alat", "ruangan", "mutasi"], () => {
      refresh();
      pulseLive();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pulseLive() {
    setLive(true);
    setTimeout(() => setLive(false), 1600);
  }

  async function refresh() {
    try {
      const [alat, mutasi, ruangan] = await Promise.all([
        getAlatList(),
        getMutasiList(),
        getRuanganList(),
      ]);
      setAlatList(alat);
      setMutasiList(mutasi);
      const lokasiSet = new Set(ruangan.map((r) => r.nama));
      setLokasiAktif(lokasiSet.size);
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message ?? "Gagal memuat data dari database.");
    } finally {
      setLoaded(true);
    }
  }

  const mutasiHariIni = useMemo(
    () => mutasiList.filter((m) => isToday(m.waktu)).length,
    [mutasiList]
  );

  // mutasiList is already ordered by waktu desc (see getMutasiList), so the
  // first match per alatId is that alat's most recent mutation.
  const lastMutasiByAlat = useMemo(() => {
    const map = new Map<string, Mutasi>();
    for (const m of mutasiList) {
      if (!map.has(m.alatId)) map.set(m.alatId, m);
    }
    return map;
  }, [mutasiList]);

  const filteredMutasi = useMemo(() => {
    return mutasiList.filter((m) => {
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        m.alatNama.toLowerCase().includes(q) ||
        m.alatKode.toLowerCase().includes(q) ||
        m.petugasNama.toLowerCase().includes(q) ||
        m.lokasiTujuan.toLowerCase().includes(q) ||
        m.lokasiAsal.toLowerCase().includes(q);
      return matchQuery;
    });
  }, [mutasiList, query]);

  const filteredAlat = useMemo(() => {
    return alatList.filter((a) =>
      statusFilter === "Semua" ? true : a.status === statusFilter
    );
  }, [alatList, statusFilter]);

  // ---------- Sorting ----------
  function toggleMutasiSort(key: MutasiSortKey) {
    if (mutasiSortKey === key) {
      setMutasiSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setMutasiSortKey(key);
      setMutasiSortDir(key === "waktu" ? "desc" : "asc");
    }
  }

  function toggleAlatSort(key: AlatSortKey) {
    if (alatSortKey === key) {
      setAlatSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setAlatSortKey(key);
      setAlatSortDir("asc");
    }
  }

  const sortedMutasi = useMemo(() => {
    const arr = [...filteredMutasi];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (mutasiSortKey) {
        case "waktu":
          cmp = new Date(a.waktu).getTime() - new Date(b.waktu).getTime();
          break;
        case "alatNama":
          cmp = a.alatNama.localeCompare(b.alatNama);
          break;
        case "petugasNama":
          cmp = a.petugasNama.localeCompare(b.petugasNama);
          break;
        case "lokasiTujuan":
          cmp = a.lokasiTujuan.localeCompare(b.lokasiTujuan);
          break;
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
      }
      return mutasiSortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filteredMutasi, mutasiSortKey, mutasiSortDir]);

  const pagedMutasi = useMemo(() => {
    const start = (mutasiPage - 1) * PAGE_SIZE;
    return sortedMutasi.slice(start, start + PAGE_SIZE);
  }, [sortedMutasi, mutasiPage]);

  useEffect(() => {
    setMutasiPage(1);
  }, [query, mutasiSortKey, mutasiSortDir]);

  const sortedAlat = useMemo(() => {
    const arr = [...filteredAlat];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (alatSortKey) {
        case "nama":
          cmp = a.nama.localeCompare(b.nama);
          break;
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
        case "terakhir": {
          const ta = lastMutasiByAlat.get(a.id)?.waktu;
          const tb = lastMutasiByAlat.get(b.id)?.waktu;
          cmp = (ta ? new Date(ta).getTime() : 0) - (tb ? new Date(tb).getTime() : 0);
          break;
        }
      }
      return alatSortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filteredAlat, alatSortKey, alatSortDir, lastMutasiByAlat]);

  const pagedAlat = useMemo(() => {
    const start = (alatPage - 1) * PAGE_SIZE;
    return sortedAlat.slice(start, start + PAGE_SIZE);
  }, [sortedAlat, alatPage]);

  useEffect(() => {
    setAlatPage(1);
  }, [statusFilter, alatSortKey, alatSortDir]);

  // ---------- Chart data ----------
  const mutasiPerHari = useMemo(() => {
    const days: { key: string; label: string; date: Date }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        key: d.toDateString(),
        label: d.toLocaleDateString("id-ID", { weekday: "short" }),
        date: d,
      });
    }
    return days.map((day) => ({
      hari: day.label,
      jumlah: mutasiList.filter((m) => isSameDay(new Date(m.waktu), day.date)).length,
    }));
  }, [mutasiList]);

  const statusDistribution = useMemo(() => {
    const counts: Record<StatusAlat, number> = { Tersedia: 0, Digunakan: 0, Perbaikan: 0 };
    alatList.forEach((a) => {
      counts[a.status] = (counts[a.status] ?? 0) + 1;
    });
    return (Object.keys(counts) as StatusAlat[])
      .map((status) => ({ name: status, value: counts[status], color: STATUS_COLOR[status] }))
      .filter((d) => d.value > 0);
  }, [alatList]);

  const topLokasi = useMemo(() => {
    const counts = new Map<string, number>();
    alatList.forEach((a) => {
      counts.set(a.lokasiSaatIni, (counts.get(a.lokasiSaatIni) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([lokasi, jumlah]) => ({ lokasi, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);
  }, [alatList]);

  // Top alat yang paling sering dipindahkan, plus petugas yang paling sering
  // memindahkannya (untuk ditampilkan di tooltip chart).
  const topAlatDipindahkan = useMemo(() => {
    const byAlat = new Map<
      string,
      { alatNama: string; alatKode: string; total: number; petugas: Map<string, number> }
    >();
    mutasiList.forEach((m) => {
      if (!byAlat.has(m.alatId)) {
        byAlat.set(m.alatId, {
          alatNama: m.alatNama,
          alatKode: m.alatKode,
          total: 0,
          petugas: new Map(),
        });
      }
      const entry = byAlat.get(m.alatId)!;
      entry.total += 1;
      entry.petugas.set(m.petugasNama, (entry.petugas.get(m.petugasNama) ?? 0) + 1);
    });

    return Array.from(byAlat.values())
      .map((e) => {
        let topPetugas = "-";
        let topCount = 0;
        e.petugas.forEach((count, nama) => {
          if (count > topCount) {
            topCount = count;
            topPetugas = nama;
          }
        });
        return {
          alat: e.alatNama,
          kode: e.alatKode,
          total: e.total,
          topPetugas,
          topCount,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [mutasiList]);

  const hasChartData = alatList.length > 0 || mutasiList.length > 0;

  const stats = [
    {
      label: "Total Alat Terdaftar",
      value: alatList.length,
      accent: "from-brand to-brand-cyan",
      icon: (
        <path d="M20 7h-3V5a2 2 0 00-2-2H9a2 2 0 00-2 2v2H4a1 1 0 00-1 1v11a2 2 0 002 2h14a2 2 0 002-2V8a1 1 0 00-1-1zM9 5h6v2H9V5z" />
      ),
    },
    {
      label: "Mutasi Hari Ini",
      value: mutasiHariIni,
      accent: "from-emerald-500 to-emerald-600",
      icon: <path d="M13 3l7 7-7 7M20 10H4M11 21l-7-7 7-7M4 14h16" />,
    },
    {
      label: "Lokasi Stasioner Aktif",
      value: lokasiAktif,
      accent: "from-amber-500 to-amber-600",
      icon: <path d="M12 2C8 2 5 5 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fadeIn">
      {!isSupabaseConfigured && <ConfigWarning />}
      {isSupabaseConfigured && loadError && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-950">
            Dashboard Pemantauan
          </h1>
          <p className="text-sm sm:text-base text-muted">
            Ringkasan status alat, lokasi, dan riwayat mutasi secara real-time.
          </p>
        </div>
        {isSupabaseConfigured && (
          <span className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-white border border-border text-xs font-semibold text-muted self-start sm:self-auto">
            <span
              className={`h-2 w-2 rounded-full transition-colors ${
                live ? "bg-success" : "bg-emerald-400"
              }`}
            />
            {live ? "Data diperbarui..." : "Tersinkron langsung"}
          </span>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 mb-6">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-surface border border-border rounded-2xl p-5 shadow-card flex items-center gap-4"
          >
            <div
              className={`h-12 w-12 shrink-0 rounded-xl bg-gradient-to-br ${s.accent} flex items-center justify-center shadow-card`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {s.icon}
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-2xl font-bold text-navy-950 leading-none tabular-nums">
                {loaded ? s.value : "-"}
              </p>
              <p className="text-xs sm:text-sm text-muted mt-1.5 truncate">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="lg:col-span-2 bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6">
          <h2 className="font-bold text-navy-950">Mutasi 7 Hari Terakhir</h2>
          <p className="text-xs text-muted mt-0.5 mb-4">Jumlah perpindahan alat per hari</p>
          {mutasiList.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-sm text-muted">
              Belum ada data mutasi.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={mutasiPerHari} margin={{ left: -20, right: 8, top: 4 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="hari"
                  tick={{ fontSize: 12, fill: "#475569" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#475569" }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={{ color: "#0f172a", fontWeight: 600 }}
                  formatter={(value: any) => [`${value} mutasi`, ""]}
                />
                <Bar dataKey="jumlah" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6">
          <h2 className="font-bold text-navy-950">Distribusi Status Alat</h2>
          <p className="text-xs text-muted mt-0.5 mb-2">Berdasarkan kondisi saat ini</p>
          {statusDistribution.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-sm text-muted">
              Belum ada data alat.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="55%"
                  outerRadius="80%"
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {statusDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value: any, name: any) => [`${value} alat`, name]}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  iconType="circle"
                  iconSize={8}
                  formatter={(value) => <span className="text-xs text-muted">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {hasChartData && topLokasi.length > 0 && (
        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 mb-6">
          <h2 className="font-bold text-navy-950">Lokasi dengan Alat Terbanyak</h2>
          <p className="text-xs text-muted mt-0.5 mb-4">Jumlah alat yang saat ini berada di tiap ruangan</p>
          <ResponsiveContainer width="100%" height={Math.max(180, topLokasi.length * 44)}>
            <BarChart
              data={topLokasi}
              layout="vertical"
              margin={{ left: 8, right: 24, top: 4, bottom: 4 }}
            >
              <CartesianGrid horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
              <YAxis
                type="category"
                dataKey="lokasi"
                tick={{ fontSize: 12, fill: "#0f172a" }}
                axisLine={false}
                tickLine={false}
                width={140}
              />
              <Tooltip
                cursor={{ fill: "#f1f5f9" }}
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value: any) => [`${value} alat`, ""]}
              />
              <Bar dataKey="jumlah" fill="#0284c7" radius={[0, 6, 6, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {topAlatDipindahkan.length > 0 && (
        <div className="bg-surface border border-border rounded-2xl shadow-card p-5 sm:p-6 mb-6">
          <h2 className="font-bold text-navy-950">Alat Paling Sering Dipindahkan</h2>
          <p className="text-xs text-muted mt-0.5 mb-4">
            Berdasarkan jumlah mutasi &mdash; arahkan kursor ke batang untuk melihat petugas yang paling sering memindahkannya
          </p>
          <ResponsiveContainer width="100%" height={Math.max(180, topAlatDipindahkan.length * 44)}>
            <BarChart
              data={topAlatDipindahkan}
              layout="vertical"
              margin={{ left: 8, right: 24, top: 4, bottom: 4 }}
            >
              <CartesianGrid horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} axisLine={{ stroke: "#e2e8f0" }} tickLine={false} />
              <YAxis
                type="category"
                dataKey="alat"
                tick={{ fontSize: 12, fill: "#0f172a" }}
                axisLine={false}
                tickLine={false}
                width={140}
                tickFormatter={(value: string) => (value.length > 18 ? `${value.slice(0, 18)}…` : value)}
              />
              <Tooltip cursor={{ fill: "#f1f5f9" }} content={<TopAlatTooltip />} />
              <Bar dataKey="total" fill="#7c3aed" radius={[0, 6, 6, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Mutation history table */}
        <div className="xl:col-span-2 bg-surface border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
            <div>
              <h2 className="font-bold text-navy-950">Riwayat Mutasi Alat</h2>
              <p className="text-xs text-muted mt-0.5">
                {filteredMutasi.length} catatan ditemukan
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4-4" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari alat, petugas, lokasi..."
                className="w-full h-11 pl-9 pr-3 rounded-lg border border-border bg-background text-sm text-navy-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand transition-shadow"
              />
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-border">
                  <th className="px-5 py-3 font-semibold">
                    <button onClick={() => toggleMutasiSort("alatNama")} className="inline-flex items-center gap-1 hover:text-navy-950 transition-colors">
                      Alat <SortIcon active={mutasiSortKey === "alatNama"} dir={mutasiSortDir} />
                    </button>
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    <button onClick={() => toggleMutasiSort("petugasNama")} className="inline-flex items-center gap-1 hover:text-navy-950 transition-colors">
                      Petugas <SortIcon active={mutasiSortKey === "petugasNama"} dir={mutasiSortDir} />
                    </button>
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    <button onClick={() => toggleMutasiSort("lokasiTujuan")} className="inline-flex items-center gap-1 hover:text-navy-950 transition-colors">
                      Asal → Tujuan <SortIcon active={mutasiSortKey === "lokasiTujuan"} dir={mutasiSortDir} />
                    </button>
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    <button onClick={() => toggleMutasiSort("waktu")} className="inline-flex items-center gap-1 hover:text-navy-950 transition-colors">
                      Waktu <SortIcon active={mutasiSortKey === "waktu"} dir={mutasiSortDir} />
                    </button>
                  </th>
                  <th className="px-5 py-3 font-semibold">
                    <button onClick={() => toggleMutasiSort("status")} className="inline-flex items-center gap-1 hover:text-navy-950 transition-colors">
                      Status <SortIcon active={mutasiSortKey === "status"} dir={mutasiSortDir} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedMutasi.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-muted text-sm">
                      Belum ada riwayat mutasi yang cocok.
                    </td>
                  </tr>
                )}
                {pagedMutasi.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0 hover:bg-background/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-navy-950">{m.alatNama}</p>
                      <p className="text-xs text-muted">{m.alatKode}</p>
                    </td>
                    <td className="px-5 py-3.5 text-navy-950">{m.petugasNama}</td>
                    <td className="px-5 py-3.5 text-muted">
                      {m.lokasiAsal} <span className="text-slate-400">→</span> {m.lokasiTujuan}
                    </td>
                    <td className="px-5 py-3.5 text-muted whitespace-nowrap">{formatWaktu(m.waktu)}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${MUTASI_BADGE[m.status]}`}
                      >
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card view */}
          <div className="md:hidden divide-y divide-border">
            {pagedMutasi.length === 0 && (
              <p className="px-5 py-10 text-center text-muted text-sm">
                Belum ada riwayat mutasi yang cocok.
              </p>
            )}
            {pagedMutasi.map((m) => (
              <div key={m.id} className="p-4 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-navy-950 text-sm">{m.alatNama}</p>
                    <p className="text-xs text-muted">{m.alatKode}</p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${MUTASI_BADGE[m.status]}`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  {m.lokasiAsal} <span className="text-slate-400">→</span> {m.lokasiTujuan}
                </p>
                <div className="flex items-center justify-between text-xs text-muted pt-1 border-t border-border/70">
                  <span>{m.petugasNama}</span>
                  <span>{formatWaktu(m.waktu)}</span>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={mutasiPage}
            totalItems={sortedMutasi.length}
            pageSize={PAGE_SIZE}
            onPageChange={setMutasiPage}
          />
        </div>

        {/* Alat status list */}
        <div className="bg-surface border border-border rounded-2xl shadow-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-border flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-navy-950">Status Lokasi Alat</h2>
                <p className="text-xs text-muted mt-0.5">Posisi &amp; mutasi terakhir tiap alat</p>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "Semua" | StatusAlat)}
                className="h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand shrink-0"
              >
                <option value="Semua">Semua</option>
                <option value="Tersedia">Tersedia</option>
                <option value="Digunakan">Digunakan</option>
                <option value="Perbaikan">Perbaikan</option>
              </select>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted shrink-0">Urutkan:</span>
              <select
                value={alatSortKey}
                onChange={(e) => setAlatSortKey(e.target.value as AlatSortKey)}
                className="h-8 px-2 rounded-lg border border-border bg-background text-xs font-medium text-navy-950 focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="nama">Nama Alat</option>
                <option value="status">Status</option>
                <option value="terakhir">Terakhir Dipindahkan</option>
              </select>
              <button
                onClick={() => setAlatSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                aria-label="Balik urutan"
                className="h-8 w-8 flex items-center justify-center rounded-lg border border-border text-navy-950 hover:bg-background transition-colors shrink-0"
              >
                <SortIcon active dir={alatSortDir} />
              </button>
            </div>
          </div>
          <div className="divide-y divide-border max-h-[560px] overflow-y-auto scrollbar-thin">
            {pagedAlat.length === 0 && (
              <p className="px-5 py-10 text-center text-muted text-sm">
                Tidak ada alat dengan status ini.
              </p>
            )}
            {pagedAlat.map((a) => {
              const lastMutasi = lastMutasiByAlat.get(a.id);
              return (
                <div key={a.id} className="p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-navy-950 text-sm truncate">{a.nama}</p>
                      <p className="text-xs text-muted mt-0.5 truncate">
                        {a.kode} &middot; {a.lokasiSaatIni}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${STATUS_STYLES[a.status]}`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted pl-0.5">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </svg>
                    {lastMutasi ? (
                      <span className="truncate">
                        {formatRelatif(lastMutasi.waktu)} oleh{" "}
                        <span className="font-medium text-navy-950">{lastMutasi.petugasNama}</span>
                      </span>
                    ) : (
                      <span>Belum ada riwayat mutasi</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            page={alatPage}
            totalItems={sortedAlat.length}
            pageSize={PAGE_SIZE}
            onPageChange={setAlatPage}
          />

          <div className="p-4 border-t border-border">
            <Link
              href="/generate"
              className="flex items-center justify-center h-11 w-full rounded-lg bg-brand hover:bg-brand-dark text-white text-sm font-semibold transition-colors shadow-card"
            >
              + Tambah Alat Baru
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
