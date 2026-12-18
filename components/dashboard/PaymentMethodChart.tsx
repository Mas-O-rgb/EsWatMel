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

interface PaymentMethodChartProps {
  items: PaymentStatItem[];
}

const DOT_COLORS: Record<string, string> = {
  tunai: "bg-emerald-500",
  qris: "bg-amber-500",
  transfer: "bg-blue-600",
};

const HEX_COLORS: Record<string, string> = {
  tunai: "#22c55e",
  qris: "#f59e0b",
  transfer: "#0ea5e9",
};

export default function PaymentMethodChart({ items }: PaymentMethodChartProps) {
  const totalTx = items.reduce((sum, it) => sum + (Number(it.count) || 0), 0);

  let acc = 0;
  const segments = items.map((it) => {
    const computedPct =
      typeof it.pct === "number"
        ? Math.max(0, it.pct)
        : totalTx > 0
        ? ((Number(it.count) || 0) / totalTx) * 100
        : 0;
    const start = acc;
    acc = Math.min(100, acc + computedPct);
    return {
      ...it,
      pct: computedPct,
      color: it.color || HEX_COLORS[it.method.toLowerCase()] || "#64748b",
      start,
      end: acc,
    };
  });

  const donutStyle = {
    background:
      segments.length > 0 && acc > 0
        ? `conic-gradient(${segments
            .map((s) => `${s.color} ${s.start}% ${s.end}%`)
            .join(", ")}, #f1f5f9 ${acc}% 100%)`
        : "#f1f5f9",
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col justify-center h-full">
      <div className="flex items-center justify-center gap-4 py-0.5">
        <div
          className="w-28 h-28 sm:w-32 sm:h-32 rounded-full shrink-0 flex items-center justify-center"
          style={donutStyle}
        >
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white px-2 flex flex-col items-center justify-center text-center leading-tight">
            <span className="text-sm font-extrabold text-slate-800 tabular-nums mt-0.5">
              {totalTx}
            </span>
            <span className="text-[9px] font-medium text-slate-500">
              Transaksi
            </span>
          </div>
        </div>

        <div className="space-y-2 min-w-0">
          {segments.map((row) => (
            <div key={row.method} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      DOT_COLORS[row.method.toLowerCase()] || "bg-slate-400"
                    }`}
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