"use client";

import React, { useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Product } from "@/lib/types";

export interface TopProductsSaleEntry {
  product_id: number;
  transaction_id?: number;
  date: string;
  quantity: number;
  txCount?: number;
}

export type DashboardFilterPeriod = "daily" | "weekly" | "monthly" | "range" | "all";

interface TopProductsChartProps {
  entries: TopProductsSaleEntry[];
  catalogProducts: Product[];
  maxProducts?: number;
  /** Periode aktif dari toolbar utama halaman admin. */
  period?: DashboardFilterPeriod;
  /** Tanggal acuan (YYYY-MM-DD WIB) untuk mode daily/weekly/monthly. */
  selectedDate?: string;
  /** Tanggal mulai (YYYY-MM-DD WIB) untuk mode range. */
  startDate?: string;
  /** Tanggal akhir (YYYY-MM-DD WIB) untuk mode range. */
  endDate?: string;
}

type BucketMode = "daily" | "weekly" | "monthly";
type GradationLevel = "empty" | "sedikit" | "lumayan_sedikit" | "lumayan_banyak" | "banyak";

// Palet warna inline agar konsisten di layar maupun saat cetak laporan
const GRADATION_STYLE: Record<GradationLevel, { bg: string; fg: string; label: string }> = {
  empty: { bg: "#f1f5f9", fg: "#94a3b8", label: "Kosong" },
  sedikit: { bg: "#e0f2fe", fg: "#334155", label: "Sedikit" },
  lumayan_sedikit: { bg: "#7dd3fc", fg: "#0f172a", label: "Lumayan sedikit" },
  lumayan_banyak: { bg: "#3b82f6", fg: "#ffffff", label: "Lumayan banyak" },
  banyak: { bg: "#1d4ed8", fg: "#ffffff", label: "Banyak" },
};

const BULAN_INDO_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

// Mengambil tanggal hari ini dalam format YYYY-MM-DD (WIB) sebagai fallback aman
function getTodayWibKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Menggeser kunci YYYY-MM-DD sejumlah hari tertentu (anchor UTC siang agar bebas geser DST/TZ)
function shiftDateKey(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

// Menghitung selisih hari inklusif antara dua tanggal YYYY-MM-DD
function diffDaysInclusive(startKey: string, endKey: string): number {
  const [sy, sm, sd] = startKey.split("-").map(Number);
  const [ey, em, ed] = endKey.split("-").map(Number);
  const startMs = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const endMs = Date.UTC(ey, (em || 1) - 1, ed || 1);
  return Math.max(1, Math.floor((endMs - startMs) / 86_400_000) + 1);
}

// Mengambil kunci hari Senin pada pekan yang sama
function getMondayKey(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

// Mengambil kunci awal bulan (YYYY-MM-01)
function getMonthKey(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

// Membangun daftar bucket kolom berdasarkan rentang [startKey, endKey] dan mode agregasi
function buildBucketsInRange(
  startKey: string,
  endKey: string,
  bucketMode: BucketMode
): string[] {
  const [minKey, maxKey] = startKey <= endKey ? [startKey, endKey] : [endKey, startKey];
  const keys: string[] = [];

  if (bucketMode === "daily") {
    let cur = minKey;
    let guard = 0;
    while (cur <= maxKey && guard < 62) {
      keys.push(cur);
      cur = shiftDateKey(cur, 1);
      guard += 1;
    }
    return keys;
  }

  if (bucketMode === "weekly") {
    let cur = getMondayKey(minKey);
    const endWeek = getMondayKey(maxKey);
    let guard = 0;
    while (cur <= endWeek && guard < 24) {
      keys.push(cur);
      cur = shiftDateKey(cur, 7);
      guard += 1;
    }
    return keys;
  }

  // Mode bulanan
  const [sy, sm] = minKey.split("-").map(Number);
  const [ey, em] = maxKey.split("-").map(Number);
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 24) {
    keys.push(`${y}-${String(m).padStart(2, "0")}-01`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return keys;
}

// Format header kolom singkat bahasa Indonesia
function formatColumnHeader(key: string, mode: BucketMode): string {
  const [y, m, d] = key.split("-").map(Number);
  const monthShort = BULAN_INDO_SINGKAT[(m || 1) - 1] || "";
  const dayStr = String(d || 1).padStart(2, "0");

  if (mode === "daily") return `${dayStr} ${monthShort}`;
  if (mode === "weekly") return `Mg ${dayStr} ${monthShort}`;
  return `${monthShort} ${String(y || "").slice(-2)}`;
}

// Format tanggal lengkap untuk panel detail & tooltip
function formatFullDateIndo(key: string, mode: BucketMode): string {
  const [y, m, d] = key.split("-").map(Number);
  const monthShort = BULAN_INDO_SINGKAT[(m || 1) - 1] || "";
  const dayStr = String(d || 1).padStart(2, "0");
  const monthStr = String(m || 1).padStart(2, "0");

  if (mode === "daily") return `${dayStr}/${monthStr}/${y}`;
  if (mode === "weekly") return `Minggu mulai ${dayStr} ${monthShort} ${y}`;
  return `${monthShort} ${y}`;
}

export default function TopProductsChart({
  entries,
  catalogProducts,
  maxProducts = 6,
  period = "daily",
  selectedDate,
  startDate,
  endDate,
}: TopProductsChartProps) {
  const [compact, setCompact] = useState(true);
  const [selectedCell, setSelectedCell] = useState<{
    productId: number;
    productName: string;
    colKey: string;
    cups: number;
    txCount: number;
    score: number;
    levelLabel: string;
  } | null>(null);

  const { matrixRows, columns, bucketMode, maxScore } = useMemo(() => {
    const todayKey = getTodayWibKey();
    const anchorKey =
      selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : todayKey;

    let mode: BucketMode = "daily";
    let activeCols: string[] = [];

    if (period === "daily") {
      mode = "daily";
      const count = compact ? 7 : 12;
      activeCols = buildBucketsInRange(shiftDateKey(anchorKey, -(count - 1)), anchorKey, "daily");
    } else if (period === "weekly") {
      mode = "weekly";
      const count = compact ? 7 : 12;
      const endWeek = getMondayKey(anchorKey);
      activeCols = buildBucketsInRange(shiftDateKey(endWeek, -(count - 1) * 7), endWeek, "weekly");
    } else if (period === "monthly") {
      mode = "monthly";
      const count = compact ? 7 : 12;
      const [y, m] = anchorKey.split("-").map(Number);
      const startMonth = new Date(Date.UTC(y, (m || 1) - count, 1)).toISOString().slice(0, 10);
      const endMonth = `${anchorKey.slice(0, 7)}-01`;
      activeCols = buildBucketsInRange(startMonth, endMonth, "monthly");
    } else if (period === "range") {
      const rawStart =
        startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : anchorKey;
      const rawEnd =
        endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : rawStart;
      const [minKey, maxKey] = rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];
      const spanDays = diffDaysInclusive(minKey, maxKey);

      if (spanDays <= 14) mode = "daily";
      else if (spanDays <= 60) mode = "weekly";
      else mode = "monthly";

      activeCols = buildBucketsInRange(minKey, maxKey, mode).slice(-(compact ? 14 : 24));
    } else {
      // Mode "all": ambil rentang min-max dari entries yang tersedia
      const dates = entries
        .map((e) => (e.date || "").slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();

      if (dates.length === 0) {
        mode = "monthly";
        activeCols = [];
      } else {
        const minKey = dates[0];
        const maxKey = dates[dates.length - 1];
        const spanDays = diffDaysInclusive(minKey, maxKey);
        mode = spanDays <= 14 ? "daily" : spanDays <= 90 ? "weekly" : "monthly";
        activeCols = buildBucketsInRange(minKey, maxKey, mode).slice(-(compact ? 12 : 24));
      }
    }

    // Agregasi per produk & per kolom (hitung transaksi unik jika transaction_id tersedia)
    const cellMap = new Map<
      number,
      Map<string, { cups: number; txIds: Set<string>; fallbackTx: number }>
    >();
    const productTxMap = new Map<number, { txIds: Set<string>; fallbackTx: number }>();
    const latestColKey = activeCols[activeCols.length - 1] || "";

    for (let idx = 0; idx < entries.length; idx += 1) {
      const en = entries[idx];
      const dateStr = (en.date || "").slice(0, 10);
      if (!dateStr) continue;

      const bucket =
        mode === "daily"
          ? dateStr
          : mode === "weekly"
          ? getMondayKey(dateStr)
          : getMonthKey(dateStr);

      if (!activeCols.includes(bucket)) continue;

      const pid = Number(en.product_id);
      let pMap = cellMap.get(pid);
      if (!pMap) {
        pMap = new Map();
        cellMap.set(pid, pMap);
      }

      const prev = pMap.get(bucket) || {
        cups: 0,
        txIds: new Set<string>(),
        fallbackTx: 0,
      };
      const prodTx = productTxMap.get(pid) || {
        txIds: new Set<string>(),
        fallbackTx: 0,
      };

      const addCups = Number(en.quantity) || 0;
      prev.cups += addCups;

      if (typeof en.transaction_id === "number" && !Number.isNaN(en.transaction_id)) {
        const txKey = String(en.transaction_id);
        prev.txIds.add(txKey);
        prodTx.txIds.add(txKey);
      } else {
        const addTx = Number(en.txCount ?? 1) || 1;
        prev.fallbackTx += addTx;
        prodTx.fallbackTx += addTx;
      }

      pMap.set(bucket, prev);
      productTxMap.set(pid, prodTx);
    }

    let peakScore = 1;
    const rowsWithMeta = catalogProducts.map((p) => {
      const pMap = cellMap.get(p.id);
      const prodTx = productTxMap.get(p.id);
      let totalCups = 0;

      const cells = activeCols.map((k) => {
        const stat = pMap?.get(k);
        const cups = stat?.cups || 0;
        const txCount = stat
          ? stat.txIds.size > 0
            ? stat.txIds.size
            : stat.fallbackTx
          : 0;
        totalCups += cups;
        const score = cups + txCount * 2;
        if (score > peakScore) peakScore = score;
        return { key: k, cups, txCount, score };
      });

      const totalTx = prodTx
        ? prodTx.txIds.size > 0
          ? prodTx.txIds.size
          : prodTx.fallbackTx
        : 0;

      const latestCell = cells[cells.length - 1] || {
        key: latestColKey,
        cups: 0,
        txCount: 0,
        score: 0,
      };

      const overallScore = totalCups + totalTx * 2;

      return {
        id: p.id,
        name: p.name,
        totalCups,
        totalTx,
        overallScore,
        latestScore: latestCell.score,
        cells,
      };
    });

    // Untuk "range" dan "all", urutkan berdasarkan akumulasi rentang; untuk mode lain prioritaskan kolom terbaru
    const useOverallSort = period === "range" || period === "all";
    const ranked = rowsWithMeta
      .sort((a, b) => {
        if (useOverallSort) {
          if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
          return b.totalCups - a.totalCups;
        }
        if (b.latestScore !== a.latestScore) return b.latestScore - a.latestScore;
        if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
        return b.totalCups - a.totalCups;
      })
      .slice(0, maxProducts);

    return {
      matrixRows: ranked,
      columns: activeCols,
      bucketMode: mode,
      maxScore: peakScore,
    };
  }, [entries, catalogProducts, maxProducts, period, selectedDate, startDate, endDate, compact]);

  const getGradation = (score: number): GradationLevel => {
    if (score <= 0) return "empty";
    const ratio = score / maxScore;
    if (ratio >= 0.75) return "banyak";
    if (ratio >= 0.5) return "lumayan_banyak";
    if (ratio >= 0.25) return "lumayan_sedikit";
    return "sedikit";
  };

  const activeDetail = useMemo(() => {
    if (selectedCell) return selectedCell;
    const topRow = matrixRows[0];
    if (!topRow || topRow.cells.length === 0) return null;
    const last = topRow.cells[topRow.cells.length - 1];
    const level = getGradation(last.score);
    return {
      productId: topRow.id,
      productName: topRow.name,
      colKey: last.key,
      cups: last.cups,
      txCount: last.txCount,
      score: last.score,
      levelLabel: GRADATION_STYLE[level].label,
    };
  }, [selectedCell, matrixRows, maxScore]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5 print:break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">Top Products</h3>
        </div>

        <button
          type="button"
          onClick={() => setCompact((v) => !v)}
          aria-label="Ubah jumlah kolom"
          className="h-7 w-7 rounded-md border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 transition cursor-pointer touch-manipulation print:hidden"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>

      {/* Info detail sentuh / aktif */}
      {activeDetail && (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="font-bold text-slate-800">{activeDetail.productName}</span>
            <span className="text-slate-400 ml-1.5 tabular-nums">
              ({formatFullDateIndo(activeDetail.colKey, bucketMode)})
            </span>
          </div>
          <div className="flex items-center gap-2.5 tabular-nums shrink-0">
            <span className="font-semibold text-blue-700">{activeDetail.cups} cup</span>
          </div>
        </div>
      )}

      {/* Header label kolom format Indonesia */}
      {columns.length > 0 && (
        <div className="grid grid-cols-12 items-center gap-1.5 text-[10px] text-slate-400">
          <span className="col-span-4 sm:col-span-3 font-semibold text-slate-500">Varian</span>
          <div
            className="col-span-8 sm:col-span-9 grid gap-1 text-center tabular-nums"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map((col) => (
              <span key={col} className="truncate">
                {formatColumnHeader(col, bucketMode)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Baris produk terurut dari penjualan terbanyak */}
      <div className="space-y-1.5">
        {matrixRows.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
            Belum ada data penjualan produk pada periode ini.
          </div>
        ) : (
          matrixRows.map((row) => (
            <div key={row.id} className="grid grid-cols-12 items-center gap-1.5">
              <div className="col-span-4 sm:col-span-3 min-w-0 pr-1">
                <p className="text-xs font-semibold text-slate-800 truncate">{row.name}</p>
                <p className="text-[10px] text-slate-400 tabular-nums truncate">
                  {row.totalCups} cup
                </p>
              </div>

              <div
                className="col-span-8 sm:col-span-9 grid gap-1"
                style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
              >
                {row.cells.map((cell) => {
                  const level = getGradation(cell.score);
                  const styleSpec = GRADATION_STYLE[level];
                  const isSelected =
                    selectedCell?.productId === row.id && selectedCell?.colKey === cell.key;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() =>
                        setSelectedCell({
                          productId: row.id,
                          productName: row.name,
                          colKey: cell.key,
                          cups: cell.cups,
                          txCount: cell.txCount,
                          score: cell.score,
                          levelLabel: styleSpec.label,
                        })
                      }
                      title={`${row.name} (${formatFullDateIndo(cell.key, bucketMode)}): ${cell.cups} cup • ${cell.txCount} tx (${styleSpec.label})`}
                      style={{ backgroundColor: styleSpec.bg, color: styleSpec.fg }}
                      className={`h-6 rounded-sm text-[10px] font-bold tabular-nums flex items-center justify-center transition cursor-pointer touch-manipulation print:border print:border-slate-300 ${
                        isSelected ? "ring-2 ring-slate-900/70 scale-[1.03]" : ""
                      }`}
                    >
                      {cell.cups > 0 ? cell.cups : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Legenda gradasi 4 tingkat */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[10px] text-slate-600">
        <div className="flex flex-wrap items-center gap-2.5">
          {(
            [
              ["sedikit", "Sedikit", "<25%"],
              ["lumayan_sedikit", "Lumayan sedikit", "25–49%"],
              ["lumayan_banyak", "Lumayan banyak", "50–74%"],
              ["banyak", "Banyak", "≥75%"],
            ] as const
          ).map(([lvl, text, pctLabel]) => (
            <span
              key={lvl}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-50/90 px-1.5 py-0.5 border border-slate-200/70 print:bg-white"
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0 print:border print:border-slate-300"
                style={{ backgroundColor: GRADATION_STYLE[lvl].bg }}
              />
              <span className="font-medium text-slate-700">{text}</span>
              <span className="text-slate-400 tabular-nums print:text-slate-600">
                {pctLabel}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}