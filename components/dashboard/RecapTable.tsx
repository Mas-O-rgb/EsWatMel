"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { buildTrendData, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

interface RecapTableProps {
  rows: RecapRow[];
  period: RecapPeriod;
  pageSize?: number;
}

export default function RecapTable({
  rows,
  period,
  pageSize = 10,
}: RecapTableProps) {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(pageSize);

  const totalPages = Math.max(1, Math.ceil(rows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * itemsPerPage;

  // Reset ke halaman pertama saat periode atau jumlah baris per halaman berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [period, itemsPerPage]);

  // Bangun lookup selisih laba (tren) dan label periode sekali saja agar render tabel ringan
  const { trendMap, labelMap } = useMemo(() => {
    const built = buildTrendData(rows, period);
    const nextTrend = new Map<string, number>();
    const nextLabel = new Map<string, string>();

    for (const item of built) {
      nextTrend.set(item.periode, item.deltaLaba);
      nextLabel.set(item.periode, item.label);
    }

    return { trendMap: nextTrend, labelMap: nextLabel };
  }, [rows, period]);

  const paginatedRows = useMemo(
    () => rows.slice(startIdx, startIdx + itemsPerPage),
    [rows, startIdx, itemsPerPage]
  );

  const startItem = rows.length === 0 ? 0 : startIdx + 1;
  const endItem = Math.min(safePage * itemsPerPage, rows.length);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden text-xs">
      {/* Header tabel + indikator halaman di pojok kanan */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-800">
            Tabel Rekap Keuangan (
            {period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"})
          </h3>
          <p className="text-[11px] text-slate-500">
            Pemasukan, pengeluaran bahan harian, perlengkapan, laba kotor, dan tren.
          </p>
        </div>

        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
          Hal {safePage} / {totalPages}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-semibold text-[11px]">
              <th className="py-2 px-3 w-11">No</th>
              <th className="py-2 px-3">Periode</th>
              <th className="py-2 px-3 text-right">Tx</th>
              <th className="py-2 px-3 text-right">Pemasukan</th>
              <th className="py-2 px-3 text-right">Bahan Harian</th>
              <th className="py-2 px-3 text-right">Perlengkapan</th>
              <th className="py-2 px-3 text-right">Total Keluar</th>
              <th className="py-2 px-3 text-right">Laba Kotor</th>
              <th className="py-2 px-3 text-right">Tren</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-400">
                  Belum ada data rekap untuk periode ini.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const bersih = Number(row.selisih_bersih) || 0;
                const delta = trendMap.get(row.periode) ?? 0;
                const periodLabel = labelMap.get(row.periode) || row.periode;
                const rowNumber = startIdx + idx + 1;

                return (
                  <tr key={row.periode} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 text-slate-500 font-medium tabular-nums">
                      {rowNumber}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {periodLabel}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600 tabular-nums">
                      {row.jumlah_transaksi}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-rose-600 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pemasukan))}
                    </td>
                    <td className="py-2 px-3 text-right text-emerald-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pengeluaran_bahan_harian))}
                    </td>
                    <td className="py-2 px-3 text-right text-amber-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.pengeluaran_perlengkapan))}
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-slate-700 whitespace-nowrap tabular-nums">
                      {formatRupiah(Number(row.total_pengeluaran))}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-bold whitespace-nowrap tabular-nums ${
                        bersih >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {formatRupiah(bersih)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap tabular-nums">
                      {delta === 0 ? (
                        <span className="text-[11px] text-slate-400">-</span>
                      ) : delta > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-600">
                          <TrendingUp className="w-3 h-3" />+{formatRupiah(delta)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-rose-600">
                          <TrendingDown className="w-3 h-3" />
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

      {/* Footer kontrol navigasi halaman */}
      {rows.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <div className="flex items-center gap-2.5">
            <span>
              <strong className="text-slate-800">
                {startItem}–{endItem}
              </strong>{" "}
              dari <strong className="text-slate-800">{rows.length}</strong>
            </span>

            <label className="inline-flex items-center gap-1">
              <span className="text-slate-500">Baris:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {[10, 15, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
              <span>Prev</span>
            </button>

            <span className="px-1.5 font-bold text-slate-800 tabular-nums">
              {safePage}/{totalPages}
            </span>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}