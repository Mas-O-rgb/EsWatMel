"use client";

import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { buildTrendData, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

interface RecapTableProps {
  rows: RecapRow[];
  period: RecapPeriod;
}

export default function RecapTable({ rows, period }: RecapTableProps) {
  const trendMap = new Map(
    buildTrendData(rows, period).map((item) => [item.periode, item.deltaLaba])
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100">
        <h3 className="text-sm sm:text-base font-bold text-slate-800">
          Tabel Rekap Keuangan (
          {period === "day" ? "Harian" : period === "week" ? "Mingguan" : "Bulanan"})
        </h3>
        <p className="text-xs text-slate-500">
          Rincian pemasukan, pengeluaran bahan harian, perlengkapan, laba kotor, dan tren.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-semibold">
              <th className="py-3 px-4">Periode</th>
              <th className="py-3 px-4 text-right">Transaksi</th>
              <th className="py-3 px-4 text-right">Pemasukan</th>
              <th className="py-3 px-4 text-right">Bahan Harian</th>
              <th className="py-3 px-4 text-right">Perlengkapan</th>
              <th className="py-3 px-4 text-right">Total Keluar</th>
              <th className="py-3 px-4 text-right">Laba Kotor</th>
              <th className="py-3 px-4 text-right">Tren</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  Belum ada data rekap untuk periode ini.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const bersih = Number(row.selisih_bersih) || 0;
                const delta = trendMap.get(row.periode) ?? 0;

                return (
                  <tr key={row.periode} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {trendMap.size > 0
                        ? buildTrendData([row], period)[0]?.label || row.periode
                        : row.periode}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                      {row.jumlah_transaksi}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-rose-600 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pemasukan))}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pengeluaran_bahan_harian))}
                    </td>
                    <td className="py-3 px-4 text-right text-amber-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pengeluaran_perlengkapan))}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.total_pengeluaran))}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-bold whitespace-nowrap tabular-nums ${
                        bersih >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {formatRupiah(bersih)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                      {delta === 0 ? (
                        <span className="text-xs text-slate-400">-</span>
                      ) : delta > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                          <TrendingUp className="w-3.5 h-3.5" />+{formatRupiah(delta)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                          <TrendingDown className="w-3.5 h-3.5" />
                          {formatRupiah(delta)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}