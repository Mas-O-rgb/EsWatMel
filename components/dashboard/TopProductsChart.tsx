"use client";

import React, { useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Product } from "@/lib/types";

export interface TopProductsSaleEntry {
  product_id: number;
  date: string;
  quantity: number;
  txCount?: number;
}

interface TopProductsChartProps {
  entries: TopProductsSaleEntry[];
  catalogProducts: Product[];
  maxProducts?: number;
}

type TopProductPeriod = "daily" | "weekly" | "monthly";

type GradationLevel = "empty" | "sedikit" | "lumayan_sedikit" | "lumayan_banyak" | "banyak";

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

function getMondayKey(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

function getMonthKey(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

function formatColumnHeader(key: string, mode: TopProductPeriod): string {
  const [y, m, d] = key.split("-").map(Number);
  const monthIdx = (m || 1) - 1;
  const monthShort = BULAN_INDO_SINGKAT[monthIdx] || "";
  const dayStr = String(d || 1).padStart(2, "0");

  if (mode === "daily") {
    return `${dayStr} ${monthShort}`;
  }
  if (mode === "weekly") {
    return `Mg ${dayStr} ${monthShort}`;
  }
  return `${monthShort} ${String(y || "").slice(-2)}`;
}

function formatFullDateIndo(key: string, mode: TopProductPeriod): string {
  const [y, m, d] = key.split("-").map(Number);
  const monthIdx = (m || 1) - 1;
  const monthShort = BULAN_INDO_SINGKAT[monthIdx] || "";
  const dayStr = String(d || 1).padStart(2, "0");
  const monthStr = String(m || 1).padStart(2, "0");

  if (mode === "daily") {
    return `${dayStr}/${monthStr}/${y}`;
  }
  if (mode === "weekly") {
    return `Minggu mulai ${dayStr} ${monthShort} ${y}`;
  }
  return `${monthShort} ${y}`;
}

export default function TopProductsChart({
  entries,
  catalogProducts,
  maxProducts = 6,
}: TopProductsChartProps) {
  const [mode, setMode] = useState<TopProductPeriod>("daily");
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

  const { matrixRows, columns, maxScore } = useMemo(() => {
    const bucketKeys: string[] = [];
    const now = new Date();
    const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const colsCount = compact ? 7 : 12;

    for (let i = colsCount - 1; i >= 0; i--) {
      const d = new Date(wibNow);
      if (mode === "daily") {
        d.setUTCDate(d.getUTCDate() - i);
        bucketKeys.push(d.toISOString().slice(0, 10));
      } else if (mode === "weekly") {
        d.setUTCDate(d.getUTCDate() - i * 7);
        const key = getMondayKey(d.toISOString().slice(0, 10));
        if (!bucketKeys.includes(key)) bucketKeys.push(key);
      } else {
        const baseMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
        const key = baseMonth.toISOString().slice(0, 10);
        if (!bucketKeys.includes(key)) bucketKeys.push(key);
      }
    }

    const activeCols = bucketKeys.slice(-colsCount);

    // Agregasi per produk & per kolom (total cups + total transaksi)
    const cellMap = new Map<number, Map<string, { cups: number; txCount: number }>>();
    const latestDayKey = activeCols[activeCols.length - 1] || "";

    for (const en of entries) {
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
        pMap = new Map<string, { cups: number; txCount: number }>();
        cellMap.set(pid, pMap);
      }

      const prev = pMap.get(bucket) || { cups: 0, txCount: 0 };
      const addCups = Number(en.quantity) || 0;
      const addTx = Number(en.txCount ?? 1) || 1;

      pMap.set(bucket, {
        cups: prev.cups + addCups,
        txCount: prev.txCount + addTx,
      });
    }

    // Nilai gabungan untuk menentukan gradasi Banyak -> Sedikit (kombinasi total cups & total transaksi)
    let peakScore = 1;
    const rowsWithMeta = catalogProducts.map((p) => {
      const pMap = cellMap.get(p.id);
      let totalCups = 0;
      let totalTx = 0;

      const cells = activeCols.map((k) => {
        const stat = pMap?.get(k) || { cups: 0, txCount: 0 };
        totalCups += stat.cups;
        totalTx += stat.txCount;
        // Bobot gabungan: total cups + (total transaksi * 2) agar frekuensi transaksi juga terhitung
        const score = stat.cups + stat.txCount * 2;
        if (score > peakScore) peakScore = score;
        return {
          key: k,
          cups: stat.cups,
          txCount: stat.txCount,
          score,
        };
      });

      const latestCell = cells[cells.length - 1] || {
        key: latestDayKey,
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

    // Urutkan berdasarkan penjualan terbanyak menurut hari/periode aktif (lalu total akumulasi)
    const ranked = rowsWithMeta
      .sort((a, b) => {
        if (b.latestScore !== a.latestScore) return b.latestScore - a.latestScore;
        if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
        return b.totalCups - a.totalCups;
      })
      .slice(0, maxProducts);

    return {
      matrixRows: ranked,
      columns: activeCols,
      maxScore: peakScore,
    };
  }, [entries, catalogProducts, maxProducts, mode, compact]);

  const getGradation = (score: number): {
    level: GradationLevel;
    label: string;
    className: string;
  } => {
    if (score <= 0) {
      return {
        level: "empty",
        label: "Kosong",
        className: "bg-slate-100 text-slate-400",
      };
    }

    const ratio = score / maxScore;
    if (ratio >= 0.75) {
      return {
        level: "banyak",
        label: "Banyak",
        className: "bg-blue-700 text-white",
      };
    }
    if (ratio >= 0.5) {
      return {
        level: "lumayan_banyak",
        label: "Lumayan banyak",
        className: "bg-blue-500 text-white",
      };
    }
    if (ratio >= 0.25) {
      return {
        level: "lumayan_sedikit",
        label: "Lumayan sedikit",
        className: "bg-sky-300 text-slate-900",
      };
    }
    return {
      level: "sedikit",
      label: "Sedikit",
      className: "bg-sky-100 text-slate-700",
    };
  };

  const activeDetail = useMemo(() => {
    if (selectedCell) return selectedCell;
    const topRow = matrixRows[0];
    if (!topRow || topRow.cells.length === 0) return null;
    const last = topRow.cells[topRow.cells.length - 1];
    const grad = getGradation(last.score);
    return {
      productId: topRow.id,
      productName: topRow.name,
      colKey: last.key,
      cups: last.cups,
      txCount: last.txCount,
      score: last.score,
      levelLabel: grad.label,
    };
  }, [selectedCell, matrixRows, maxScore]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">Top Products</h3>
          <p className="text-[11px] text-slate-400">
            Urutan penjualan terbanyak • Sentuh kotak di HP/tablet untuk melihat detail
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as TopProductPeriod);
              setSelectedCell(null);
            }}
            aria-label="Filter periode Top Products"
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
          </select>

          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            aria-label="Ubah jumlah kolom"
            className="h-7 w-7 rounded-md border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 transition cursor-pointer touch-manipulation"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Info detail sentuh / aktif */}
      {activeDetail && (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="font-bold text-slate-800">{activeDetail.productName}</span>
            <span className="text-slate-400 ml-1.5 tabular-nums">
              ({formatFullDateIndo(activeDetail.colKey, mode)})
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
          <span className="col-span-4 sm:col-span-3 font-semibold text-slate-500">
            Varian
          </span>
          <div
            className="col-span-8 sm:col-span-9 grid gap-1 text-center tabular-nums"
            style={{
              gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            }}
          >
            {columns.map((col) => (
              <span key={col} className="truncate">
                {formatColumnHeader(col, mode)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Baris produk terurut dari penjualan terbanyak */}
      <div className="space-y-1.5">
        {matrixRows.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
            Belum ada data penjualan produk.
          </div>
        ) : (
          matrixRows.map((row) => (
            <div key={row.id} className="grid grid-cols-12 items-center gap-1.5">
              <div className="col-span-4 sm:col-span-3 min-w-0 pr-1">
                <p className="text-xs font-semibold text-slate-800 truncate">{row.name}</p>
                <p className="text-[10px] text-slate-400 tabular-nums truncate">
                  {row.totalCups} cup • {row.totalTx} tx
                </p>
              </div>

              <div
                className="col-span-8 sm:col-span-9 grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
                }}
              >
                {row.cells.map((cell) => {
                  const grad = getGradation(cell.score);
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
                          levelLabel: grad.label,
                        })
                      }
                      title={`${row.name} (${formatFullDateIndo(cell.key, mode)}): ${cell.cups} cup • ${cell.txCount} tx (${grad.label})`}
                      className={`h-6 rounded-sm text-[10px] font-bold tabular-nums flex items-center justify-center transition cursor-pointer touch-manipulation ${
                        grad.className
                      } ${isSelected ? "ring-2 ring-slate-900/70 scale-[1.03]" : ""}`}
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
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[10px] text-slate-500">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-100 border border-sky-200" />
            <span>Sedikit</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-300" />
            <span>Lumayan sedikit</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" />
            <span>Lumayan banyak</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" />
            <span>Banyak</span>
          </span>
        </div>
        <span>Skor: cup + transaksi</span>
      </div>
    </div>
  );
}