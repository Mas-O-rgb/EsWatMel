"use client";

import React, { useMemo } from "react";
import { formatPeriodLabel, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

interface CashflowChartProps {
  rows: RecapRow[];
  period: RecapPeriod;
}

export default function CashflowChart({ rows, period }: CashflowChartProps) {
  const { points, maxVal } = useMemo(() => {
    const ordered = [...rows]
      .sort((a, b) => a.periode.localeCompare(b.periode))
      .slice(-14);

    let peak = 0;
    const mapped = ordered.map((r) => {
      const inc = Number(r.pemasukan) || 0;
      const exp = Number(r.total_pengeluaran) || 0;
      peak = Math.max(peak, inc, exp);
      const fullLabel = formatPeriodLabel(r.periode, period);
      const shortLabel = fullLabel.replace(/,\s*\d{4}$/, "").slice(0, 6);
      return {
        key: r.periode,
        label: shortLabel,
        fullLabel,
        inc,
        exp,
      };
    });

    return {
      points: mapped,
      maxVal: peak > 0 ? peak : 100000,
    };
  }, [rows, period]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2 h-full flex flex-col justify-between">
      <div>
        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
          Perbandingan arus kas berdasarkan periode yang dipilih.
        </h3>
      </div>

      <div className="h-32 sm:h-36 flex items-end gap-1.5 pt-3 border-b border-slate-100 pb-1 overflow-x-auto">
        {points.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            Belum ada data arus kas.
          </div>
        ) : (
          points.map((pt) => {
            const incPct = Math.max(2, Math.round((pt.inc / maxVal) * 100));
            const expPct = Math.max(2, Math.round((pt.exp / maxVal) * 100));

            return (
              <div
                key={pt.key}
                title={`${pt.fullLabel}\nPemasukan: ${formatRupiah(pt.inc)}\nPengeluaran: ${formatRupiah(pt.exp)}`}
                className="flex-1 min-w-5 h-full flex flex-col justify-end items-center gap-1"
              >
                <div className="w-full h-24 flex items-end justify-center gap-0.5">
                  <div
                    className="w-2 rounded-t-xs bg-rose-500/90 transition-all"
                    style={{ height: `${incPct}%` }}
                  />
                  <div
                    className="w-2 rounded-t-xs bg-emerald-500/90 transition-all"
                    style={{ height: `${expPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 truncate w-full text-center tabular-nums">
                  {pt.label}
                </span>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
          <span>Pemasukan</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
          <span>Pengeluaran</span>
        </span>
      </div>
    </div>
  );
}