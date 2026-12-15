"use client";

import React, { useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Product } from "@/lib/types";

export interface TopProductsSaleEntry {
  product_id: number;
  date: string;
  quantity: number;
}

interface TopProductsChartProps {
  entries: TopProductsSaleEntry[];
  catalogProducts: Product[];
  maxProducts?: number;
}

export default function TopProductsChart({
  entries,
  catalogProducts,
  maxProducts = 4,
}: TopProductsChartProps) {
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const [compact, setCompact] = useState(true);

  const { matrixRows, columns, maxQty } = useMemo(() => {
    const bucketKeys: string[] = [];
    const now = new Date();
    const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const colsCount = compact ? 7 : 12;

    for (let i = colsCount - 1; i >= 0; i--) {
      const d = new Date(wibNow);
      if (mode === "daily") {
        d.setUTCDate(d.getUTCDate() - i);
      } else {
        d.setUTCDate(d.getUTCDate() - i * 7);
      }
      bucketKeys.push(d.toISOString().slice(0, 10));
    }

    const productQtyByKey = new Map<number, Map<string, number>>();
    let peak = 1;

    for (const en of entries) {
      const dateStr = (en.date || "").slice(0, 10);
      if (!dateStr) continue;

      let bucket = dateStr;
      if (mode === "weekly") {
        const dt = new Date(`${dateStr}T00:00:00Z`);
        const day = dt.getUTCDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        dt.setUTCDate(dt.getUTCDate() + diffToMonday);
        bucket = dt.toISOString().slice(0, 10);
      }

      if (!bucketKeys.includes(bucket)) continue;

      const pid = Number(en.product_id);
      let pMap = productQtyByKey.get(pid);
      if (!pMap) {
        pMap = new Map<string, number>();
        productQtyByKey.set(pid, pMap);
      }
      const nextVal = (pMap.get(bucket) || 0) + (Number(en.quantity) || 0);
      pMap.set(bucket, nextVal);
      if (nextVal > peak) peak = nextVal;
    }

    const ranked = catalogProducts
      .map((p) => {
        const pMap = productQtyByKey.get(p.id);
        let total = 0;
        const cells = bucketKeys.map((k) => {
          const val = pMap?.get(k) || 0;
          total += val;
          return { key: k, qty: val };
        });
        return { id: p.id, name: p.name, total, cells };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, maxProducts);

    return {
      matrixRows: ranked,
      columns: bucketKeys,
      maxQty: peak,
    };
  }, [entries, catalogProducts, maxProducts, mode, compact]);

  const getCellColor = (qty: number) => {
    if (qty <= 0) return "bg-slate-100";
    const ratio = qty / maxQty;
    if (ratio >= 0.7) return "bg-blue-600";
    if (ratio >= 0.35) return "bg-blue-500/80";
    return "bg-blue-400/60";
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">Top Products</h3>
          <p className="text-[11px] text-slate-400">
            Arahkan kursor ke kotak untuk melihat jumlah cup terjual
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "daily" | "weekly")}
            aria-label="Mode tampilan Top Products"
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 focus:outline-none"
          >
            <option value="daily">Daily Sales</option>
            <option value="weekly">Weekly Sales</option>
          </select>
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            aria-label="Ubah rentang kolom"
            className="h-7 w-7 rounded-md border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 transition cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {matrixRows.map((row) => (
          <div key={row.id} className="grid grid-cols-12 items-center gap-2">
            <span className="col-span-4 sm:col-span-3 text-xs font-medium text-slate-700 truncate">
              {row.name}
            </span>
            <div
              className="col-span-8 sm:col-span-9 grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              {row.cells.map((cell) => (
                <div
                  key={cell.key}
                  title={`${row.name} (${cell.key}): ${cell.qty} cup`}
                  className={`h-5 rounded-sm transition ${getCellColor(cell.qty)}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end text-[11px] text-slate-400">
        <span>Biru = penjualan tertinggi</span>
      </div>
    </div>
  );
}