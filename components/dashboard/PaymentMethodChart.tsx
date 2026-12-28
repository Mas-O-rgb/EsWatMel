"use client";

import React from "react";
import { formatRupiah } from "@/lib/formatters";

export interface PaymentStatItem {
  method: string;
  label: string;
  count: number;
  amount: number;
  pct?: number;
  color?: string;
}

// Warna bawaan untuk tiap metode pembayaran agar konsisten di layar maupun cetak
const HEX_COLORS: Record<string, string> = {
  tunai: "#22c55e",
  qris: "#f59e0b",
  transfer: "#0ea5e9",
};

// Menghitung segmen lingkaran donut beserta persentase dan offset dash SVG
function buildDonutSegments(
  items: PaymentStatItem[],
  totalTx: number,
  circumference: number
) {
  let offsetAcc = 0;

  return items.map((it) => {
    const pct =
      typeof it.pct === "number"
        ? Math.max(0, it.pct)
        : totalTx > 0
        ? ((Number(it.count) || 0) / totalTx) * 100
        : 0;
    const length = (pct / 100) * circumference;
    const dashOffset = -offsetAcc;
    offsetAcc += length;

    return {
      ...it,
      pct,
      color: it.color || HEX_COLORS[it.method.toLowerCase()] || "#64748b",
      length,
      dashOffset,
    };
  });
}

// Merender kartu metode pembayaran dengan proporsi seimbang untuk grid 3 kolom
export default function PaymentMethodChart({ items }: { items: PaymentStatItem[] }) {
  const totalTx = items.reduce((sum, it) => sum + (Number(it.count) || 0), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const segments = buildDonutSegments(items, totalTx, circumference);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs h-full flex flex-col justify-between gap-2.5 print:break-inside-avoid">
      {/* Header 1 baris agar sejajar dengan kartu lain */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
          Metode Pembayaran
        </h3>
        <span className="text-[10px] font-medium text-slate-400 tabular-nums shrink-0">
          {totalTx} tx
        </span>
      </div>

      {/* Donut proporsional di tengah-atas */}
      <div className="relative w-28 h-28 sm:w-32 sm:h-32 mx-auto shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
          <circle cx="56" cy="56" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {segments.map(
            (s) =>
              s.length > 0 && (
                <circle
                  key={s.method}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="14"
                  strokeDasharray={`${s.length} ${circumference}`}
                  strokeDashoffset={s.dashOffset}
                />
              )
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none pointer-events-none">
          <span className="text-sm font-extrabold text-slate-800 tabular-nums">
            {totalTx}
          </span>
          <span className="text-[9px] font-medium text-slate-500 mt-0.5">
            Transaksi
          </span>
        </div>
      </div>

      {/* Rincian ringkas */}
      <div className="w-full space-y-1.5">
        {segments.map((row) => (
          <div key={row.method} className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: row.color }}
              />
              <span className="font-semibold text-slate-700 truncate">{row.label}</span>
              <span className="text-[10px] text-slate-400 tabular-nums truncate hidden sm:inline">
                {formatRupiah(Number(row.amount) || 0)}
              </span>
            </div>
            <span className="font-bold text-slate-800 tabular-nums shrink-0">
              {row.count} ({row.pct.toFixed(1).replace(".", ",")}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}