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

  // Hitung total halaman berdasarkan jumlah data dan batas baris per halaman
  const totalPages = Math.max(1, Math.ceil(rows.length / itemsPerPage));

  // Pastikan halaman aktif tetap valid saat filter periode atau jumlah baris berubah
  const safePage = Math.min(currentPage, totalPages);

  // Indeks awal halaman aktif (dipakai untuk memotong data & menghitung nomor urut)
  const startIdx = (safePage - 1) * itemsPerPage;

  useEffect(() => {
    setCurrentPage(1);
  }, [period, itemsPerPage]);

  const trendMap = useMemo(
    () =>
      new Map(
        buildTrendData(rows, period).map((item) => [item.periode, item.deltaLaba])
      ),
    [rows, period]
  );

  // Potong baris yang ditampilkan sesuai halaman aktif
  const paginatedRows = useMemo(() => {
    return rows.slice(startIdx, startIdx + itemsPerPage);
  }, [rows, startIdx, itemsPerPage]);

  const startItem = rows.length === 0 ? 0 : startIdx + 1;
  const endItem = Math.min(safePage * itemsPerPage, rows.length);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
      {/* Header tabel + indikator halaman di pojok kanan */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800">
            Tabel Rekap Keuangan (
            {period === "day" ? "Harian" : period === "week" ? "Mingguan" : "Bulanan"})
          </h3>
          <p className="text-xs text-slate-500">
            Rincian pemasukan, pengeluaran bahan harian, perlengkapan, laba kotor, dan tren.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 tabular-nums">
            Halaman {safePage} / {totalPages}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-semibold">
              <th className="py-3 px-4 w-14">No</th>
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
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  Belum ada data rekap untuk periode ini.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const bersih = Number(row.selisih_bersih) || 0;
                const delta = trendMap.get(row.periode) ?? 0;
                const rowNumber = startIdx + idx + 1;

                return (
                  <tr key={row.periode} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 font-medium tabular-nums">
                      {rowNumber}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {buildTrendData([row], period)[0]?.label || row.periode}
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

      {/* Footer kontrol navigasi halaman */}
      {rows.length > 0 && (
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Menampilkan{" "}
              <strong className="text-slate-800">
                {startItem}–{endItem}
              </strong>{" "}
              dari <strong className="text-slate-800">{rows.length}</strong> data
            </span>

            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-500">Baris:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {[10, 15, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </button>

            <span className="px-2.5 py-1.5 font-bold text-slate-800 tabular-nums">
              {safePage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}