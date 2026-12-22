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

const HEX_COLORS: Record<string, string> = {
  tunai: "#22c55e",
  qris: "#f59e0b",
  transfer: "#0ea5e9",
};

export default function PaymentMethodChart({ items }: { items: PaymentStatItem[] }) {
  const totalTx = items.reduce((sum, it) => sum + (Number(it.count) || 0), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  let offsetAcc = 0;
  const segments = items.map((it) => {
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

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col justify-center h-full print:break-inside-avoid">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-0.5">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth="16"
            />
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
                    strokeWidth="16"
                    strokeDasharray={`${s.length} ${circumference}`}
                    strokeDashoffset={s.dashOffset}
                  />
                )
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
            <span className="text-sm font-extrabold text-slate-800 tabular-nums">
              {totalTx}
            </span>
            <span className="text-[9px] font-medium text-slate-500">Transaksi</span>
          </div>
        </div>

        <div className="space-y-2 min-w-0 w-full sm:w-auto">
          {segments.map((row) => (
            <div key={row.method} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: row.color }}
                  />
                  <span>{row.label}</span>
                </span>
                <span className="font-bold text-slate-800 tabular-nums">
                  {row.count} ({row.pct.toFixed(1).replace(".", ",")}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pl-3.5 tabular-nums">
                {formatRupiah(Number(row.amount) || 0)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}