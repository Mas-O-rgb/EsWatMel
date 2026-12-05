"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPeriodLabel, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

interface CashflowChartProps {
  rows: RecapRow[];
  period: RecapPeriod;
}

export default function CashflowChart({ rows, period }: CashflowChartProps) {
  // Urutkan kronologis dari kiri ke kanan untuk grafik
  const chartData = [...rows]
    .sort((a, b) => a.periode.localeCompare(b.periode))
    .map((row) => ({
      label: formatPeriodLabel(row.periode, period),
      Pemasukan: Number(row.pemasukan) || 0,
      Pengeluaran: Number(row.total_pengeluaran) || 0,
    }));

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5">
      <div className="mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-800">
          Grafik Pemasukan vs Pengeluaran
        </h3>
        <p className="text-xs text-slate-500">
          Perbandingan arus kas berdasarkan periode yang dipilih.
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Belum ada data transaksi atau pengeluaran pada periode ini.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                tickFormatter={(val) => `${Math.round(val / 1000)}rb`}
              />
              <Tooltip
								formatter={(value) => formatRupiah(Number(value) || 0)}
								contentStyle={{
									borderRadius: "12px",
									borderColor: "#e2e8f0",
									fontSize: "12px",
								}}
							/>
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Pemasukan" fill="#e11d48" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Pengeluaran" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}