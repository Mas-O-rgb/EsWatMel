"use client";

import React from "react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatRupiah } from "@/lib/formatters";
import { RecapRow } from "@/lib/types";

interface ExpenseBreakdownChartProps {
  rows: RecapRow[];
}

const COLORS = ["#059669", "#d97706"];

export default function ExpenseBreakdownChart({ rows }: ExpenseBreakdownChartProps) {
  const totalBahanHarian = rows.reduce(
    (sum, r) => sum + (Number(r.pengeluaran_bahan_harian) || 0),
    0
  );
  const totalPerlengkapan = rows.reduce(
    (sum, r) => sum + (Number(r.pengeluaran_perlengkapan) || 0),
    0
  );

  const data = [
    { name: "Bahan Harian", value: totalBahanHarian },
    { name: "Perlengkapan", value: totalPerlengkapan },
  ].filter((item) => item.value > 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5">
      <div className="mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-800">
          Proporsi Pengeluaran
        </h3>
        <p className="text-xs text-slate-500">
          Perbandingan biaya Bahan Harian dan Perlengkapan.
        </p>
      </div>

      {data.length === 0 ? (
        <div className="h-72 flex items-center justify-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Belum ada data pengeluaran untuk ditampilkan.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={88}
                paddingAngle={4}
              >
                {data.map((_, idx) => (
                  <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
								formatter={(value) => formatRupiah(Number(value) || 0)}
								contentStyle={{
									borderRadius: "12px",
									borderColor: "#e2e8f0",
									fontSize: "12px",
								}}
							/>
              <Legend wrapperStyle={{ fontSize: "12px" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}