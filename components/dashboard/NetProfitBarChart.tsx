"use client";

import React, { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

export interface NetProfitBarChartProps {
  rows: Array<
    RecapRow & {
      date?: string;
      revenue?: number;
      expense?: number;
    }
  >;
  period: RecapPeriod;
}

interface ProfitPoint {
  key: string;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
}

// Memformat label sumbu X agar singkat dan tidak terpotong elipsis di kolom sempit
function formatShortDate(key: string, period: RecapPeriod): string {
  const dt = new Date(`${key}T00:00:00+07:00`);
  if (Number.isNaN(dt.getTime())) return key;
  if (period === "monthly") {
    return new Intl.DateTimeFormat("id-ID", { month: "short" }).format(dt);
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(dt);
}

// Menyiapkan deret laba/rugi bersih berurutan dari lama ke terbaru
function buildProfitSeries(
  rows: NetProfitBarChartProps["rows"],
  period: RecapPeriod
): { points: ProfitPoint[]; maxAbs: number } {
  const sorted = [...rows]
    .sort((a, b) => (a.periode || a.date || "").localeCompare(b.periode || b.date || ""))
    .slice(-8);

  const points: ProfitPoint[] = sorted.map((row) => {
    const key = row.periode || row.date || "";
    const income = Number(row.pemasukan ?? row.revenue ?? 0) || 0;
    const expense = Number(row.total_pengeluaran ?? row.expense ?? 0) || 0;
    const net =
      typeof row.selisih_bersih === "number" ? row.selisih_bersih : income - expense;

    return {
      key,
      label: formatShortDate(key, period),
      fullLabel: formatShortDate(key, "daily"),
      income,
      expense,
      net,
    };
  });

  const maxAbs = Math.max(
    1,
    ...points.map((pt) => Math.abs(pt.net))
  );

  return { points, maxAbs };
}

// Merender chart batang divergen laba/rugi bersih tanpa kotak highlight penuh
export default function NetProfitBarChart({ rows, period }: NetProfitBarChartProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const { points, maxAbs } = useMemo(() => buildProfitSeries(rows, period), [rows, period]);

  const active = useMemo(() => {
    if (points.length === 0) return null;
    return points.find((p) => p.key === selectedKey) ?? points[points.length - 1];
  }, [points, selectedKey]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs h-full flex flex-col justify-between gap-2 print:break-inside-avoid">
      {/* Header ringkas */}
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
            Laba / Rugi Bersih
          </h3>
          {active && (
            <span
              className={`text-xs font-extrabold tabular-nums shrink-0 ${
                active.net >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {formatRupiah(active.net)}
            </span>
          )}
        </div>
        <p className="text-[10px] text-slate-400 truncate print:hidden">
          {active
            ? `${active.fullLabel} • Omzet ${formatRupiah(active.income)} • Biaya ${formatRupiah(active.expense)}`
            : "Selisih pemasukan - pengeluaran"}
        </p>
      </div>

      {/* Area Chart Batang Divergen */}
      <div className="flex-1 min-h-[155px] flex items-stretch gap-1 pt-2 pb-1">
        {points.map((pt) => {
          const isPositive = pt.net >= 0;
          const pct = pt.net !== 0 ? Math.max(8, Math.round((Math.abs(pt.net) / maxAbs) * 100)) : 0;
          const isSelected = active?.key === pt.key;

          return (
            <button
              key={pt.key}
              type="button"
              onClick={() => setSelectedKey((prev) => (prev === pt.key ? null : pt.key))}
              title={`${pt.fullLabel}: ${formatRupiah(pt.net)}`}
              className="flex-1 min-w-0 h-full flex flex-col items-center cursor-pointer group"
            >
              {/* Separuh atas: Surplus */}
              <div className="w-full flex-1 flex items-end justify-center pb-0.5">
                {isPositive && pct > 0 && (
                  <div
                    className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${
                      isSelected ? "bg-emerald-600 ring-2 ring-emerald-200" : "bg-emerald-500 group-hover:bg-emerald-600"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                )}
              </div>

              {/* Garis nol (0) */}
              <div className="w-full h-px bg-slate-200 shrink-0" />

              {/* Separuh bawah: Defisit */}
              <div className="w-full flex-1 flex items-start justify-center pt-0.5">
                {!isPositive && pct > 0 && (
                  <div
                    className={`w-2.5 sm:w-3 rounded-b-sm transition-all ${
                      isSelected ? "bg-rose-600 ring-2 ring-rose-200" : "bg-rose-500 group-hover:bg-rose-600"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                )}
              </div>

              {/* Label tanggal */}
              <span
                className={`mt-1.5 text-[9px] leading-none whitespace-nowrap tabular-nums ${
                  isSelected ? "font-bold text-slate-900" : "text-slate-400"
                }`}
              >
                {pt.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Legenda */}
      <div className="flex items-center justify-center gap-4 text-[10px] font-medium text-slate-600 pt-0.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-xs bg-emerald-500" />
          Surplus
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-xs bg-rose-500" />
          Defisit
        </span>
      </div>
    </div>
  );
}