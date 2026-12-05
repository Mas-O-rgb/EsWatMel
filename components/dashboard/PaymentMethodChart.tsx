"use client";

import React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatRupiah } from "@/lib/formatters";

export interface PaymentStatItem {
  method: string;
  label: string;
  count: number;
  amount: number;
  color: string;
}

interface PaymentMethodChartProps {
  items: PaymentStatItem[];
}

export default function PaymentMethodChart({ items }: PaymentMethodChartProps) {
  const totalCount = items.reduce((sum, item) => sum + item.count, 0);
  const activeSlices = items.filter((item) => item.count > 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between">
      <div className="mb-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-800">Metode Pembayaran</h3>
      </div>

      {totalCount === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Belum ada data transaksi pembayaran.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center my-auto">
          <div className="sm:col-span-6 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeSlices}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  strokeWidth={0}
                >
                  {activeSlices.map((entry) => (
                    <Cell key={entry.method} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => {
                    const countVal = Number(value) || 0;
                    const pct =
                      totalCount > 0 ? ((countVal / totalCount) * 100).toFixed(2) : "0.00";
                    return [`${countVal} (${pct.replace(".", ",")}%)`, "Transaksi"];
                  }}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="sm:col-span-6 space-y-3">
            {items.map((item) => {
              const pct =
                totalCount > 0 ? ((item.count / totalCount) * 100).toFixed(2) : "0.00";
              return (
                <div key={item.method} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-slate-700 truncate">{item.label}</span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-bold text-slate-900">
                      {item.count} ({pct.replace(".", ",")}%)
                    </span>
                    <p className="text-[10px] text-slate-400">{formatRupiah(item.amount)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}