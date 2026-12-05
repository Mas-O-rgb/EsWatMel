"use client";

import React from "react";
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

function DarkCalloutTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const heading = payload[0]?.payload?.fullDateLabel || "";

  return (
    <div className="rounded-xl bg-slate-900 text-white px-3.5 py-2.5 shadow-xl border border-slate-700/80 text-xs">
      {heading && <p className="font-bold text-slate-100 mb-1.5">{heading}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span
              className="w-1 h-3.5 rounded-full shrink-0"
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
  const chartData = [...rows]
    .sort((a, b) => a.periode.localeCompare(b.periode))
    .map((row) => ({
      label: formatPeriodLabel(row.periode, period),
      fullDateLabel: formatPeriodLabel(row.periode, "week"),
      Pendapatan: Number(row.pemasukan) || 0,
      Pengeluaran: Number(row.total_pengeluaran) || 0,
    }));

  const titleText =
    mode === "pendapatan"
      ? period === "day"
        ? "Pendapatan Harian"
        : period === "week"
        ? "Pendapatan Mingguan"
        : "Pendapatan Bulanan"
      : mode === "pengeluaran"
      ? period === "day"
        ? "Pengeluaran Harian"
        : period === "week"
        ? "Pengeluaran Mingguan"
        : "Pengeluaran Bulanan"
      : "Perbandingan Pendapatan & Pengeluaran";

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5">
      <div className="mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-800">{titleText}</h3>
      </div>

      {chartData.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Belum ada data tren untuk ditampilkan pada periode ini.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 20, left: 6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => new Intl.NumberFormat("id-ID").format(Number(val) || 0)}
              />
              <Tooltip content={<DarkCalloutTooltip />} />
              {mode === "perbandingan" && <Legend wrapperStyle={{ fontSize: "12px" }} />}

              {(mode === "pendapatan" || mode === "perbandingan") && (
                <Line
                  type="monotone"
                  dataKey="Pendapatan"
                  name="Pendapatan"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#ffffff", stroke: "#3b82f6", strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: "#3b82f6", stroke: "#ffffff", strokeWidth: 2 }}
                />
              )}

              {(mode === "pengeluaran" || mode === "perbandingan") && (
                <Line
                  type="monotone"
                  dataKey="Pengeluaran"
                  name="Pengeluaran"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#ffffff", stroke: "#ef4444", strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: "#ef4444", stroke: "#ffffff", strokeWidth: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}