"use client";

import React, { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPeriodLabel, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

export type TrendMode = "pendapatan" | "pengeluaran" | "perbandingan";

interface TrendLineChartProps {
  rows: RecapRow[];
  period: RecapPeriod;
  mode: TrendMode;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    payload?: { fullDateLabel?: string };
  }>;
}

// Tooltip gelap untuk menampilkan rincian nilai per periode
function DarkCalloutTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const heading = payload[0]?.payload?.fullDateLabel || "";

  return (
    <div className="rounded-lg bg-slate-900 text-white px-3 py-2 shadow-lg border border-slate-700/80 text-[11px]">
      {heading && <p className="font-bold text-slate-100 mb-1">{heading}</p>}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <span
              className="w-1 h-3 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || "#38bdf8" }}
            />
            <span className="text-slate-300">{entry.name}:</span>
            <span className="font-bold text-white tabular-nums">
              {formatRupiah(Number(entry.value) || 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TrendLineChart({ rows, period, mode }: TrendLineChartProps) {
  // Urutkan data dari periode terlama ke terbaru dan samakan label dengan periode aktif
  const chartData = useMemo(
    () =>
      [...rows]
        .sort((a, b) => a.periode.localeCompare(b.periode))
        .map((row) => {
          const formatted = formatPeriodLabel(row.periode, period);
          return {
            periode: row.periode,
            label: formatted,
            fullDateLabel: formatted,
            Pendapatan: Number(row.pemasukan) || 0,
            Pengeluaran: Number(row.total_pengeluaran) || 0,
          };
        }),
    [rows, period]
  );

  // Judul grafik menyesuaikan mode dan periode yang dipilih
  const titleText =
    mode === "pendapatan"
      ? period === "daily"
        ? "Pendapatan Harian"
        : period === "weekly"
        ? "Pendapatan Mingguan"
        : "Pendapatan Bulanan"
      : mode === "pengeluaran"
      ? period === "daily"
        ? "Pengeluaran Harian"
        : period === "weekly"
        ? "Pengeluaran Mingguan"
        : "Pengeluaran Bulanan"
      : "Perbandingan Pendapatan & Pengeluaran";

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs sm:text-sm font-bold text-slate-800">{titleText}</h3>
      </div>

      {chartData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          Belum ada data tren untuk ditampilkan pada periode ini.
        </div>
      ) : (
        <div className="h-48 sm:h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "#64748b" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                width={52}
                tick={{ fontSize: 10, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => new Intl.NumberFormat("id-ID").format(Number(val) || 0)}
              />
              <Tooltip content={<DarkCalloutTooltip />} />
              {mode === "perbandingan" && (
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "2px" }} />
              )}

              {(mode === "pendapatan" || mode === "perbandingan") && (
                <Line
                  type="monotone"
                  dataKey="Pendapatan"
                  name="Pendapatan"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#ffffff", stroke: "#3b82f6", strokeWidth: 1.75 }}
                  activeDot={{ r: 4, fill: "#3b82f6", stroke: "#ffffff", strokeWidth: 1.75 }}
                />
              )}

              {(mode === "pengeluaran" || mode === "perbandingan") && (
                <Line
                  type="monotone"
                  dataKey="Pengeluaran"
                  name="Pengeluaran"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#ffffff", stroke: "#ef4444", strokeWidth: 1.75 }}
                  activeDot={{ r: 4, fill: "#ef4444", stroke: "#ffffff", strokeWidth: 1.75 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}