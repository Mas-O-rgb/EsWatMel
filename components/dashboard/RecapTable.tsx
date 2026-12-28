"use client";

import React, { useEffect, useMemo, useState } from "react";
import { buildTrendData, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";
import { ChevronLeft, ChevronRight, Download, TrendingDown, TrendingUp } from "lucide-react";
import { exportRecapToExcel } from "@/lib/exportRecapExcel";

export type RecapTableMode = RecapPeriod | "range";

interface RecapTableProps {
  rows: RecapRow[];
  period: RecapPeriod;
  mode?: RecapTableMode;
  onModeChange?: (mode: RecapTableMode) => void;
  rangeStart?: string;
  rangeEnd?: string;
  onRangeStartChange?: (value: string) => void;
  onRangeEndChange?: (value: string) => void;
  pageSize?: number;
}

const MODE_OPTIONS: { id: RecapTableMode; label: string }[] = [
  { id: "daily", label: "Harian" },
  { id: "weekly", label: "Mingguan" },
  { id: "monthly", label: "Bulanan" },
  { id: "range", label: "Range" },
];

export default function RecapTable({
  rows,
  period,
  mode,
  onModeChange,
  rangeStart = "",
  rangeEnd = "",
  onRangeStartChange,
  onRangeEndChange,
  pageSize = 10,
}: RecapTableProps) {
  const [internalMode, setInternalMode] = useState<RecapTableMode>(period);
  const [internalStart, setInternalStart] = useState<string>(rangeStart);
  const [internalEnd, setInternalEnd] = useState<string>(rangeEnd);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(pageSize);

  const activeMode = mode ?? internalMode;
  const activeStart = onRangeStartChange ? rangeStart : internalStart;
  const activeEnd = onRangeEndChange ? rangeEnd : internalEnd;

  const handleSelectMode = (nextMode: RecapTableMode) => {
    if (!mode) setInternalMode(nextMode);
    onModeChange?.(nextMode);
  };

  const handleStartChange = (value: string) => {
    if (!onRangeStartChange) setInternalStart(value);
    onRangeStartChange?.(value);
  };

  const handleEndChange = (value: string) => {
    if (!onRangeEndChange) setInternalEnd(value);
    onRangeEndChange?.(value);
  };

  // Filter baris berdasarkan rentang tanggal jika mode Range aktif
  const visibleRows = useMemo(() => {
    if (activeMode !== "range") return rows;

    const minDate = activeStart && activeEnd && activeStart > activeEnd ? activeEnd : activeStart;
    const maxDate = activeStart && activeEnd && activeStart > activeEnd ? activeStart : activeEnd;

    return rows.filter((row) => {
      const key = (row.periode || "").slice(0, 10);
      if (!key) return false;
      if (minDate && key < minDate) return false;
      if (maxDate && key > maxDate) return false;
      return true;
    });
  }, [rows, activeMode, activeStart, activeEnd]);

  const totalPages = Math.max(1, Math.ceil(visibleRows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * itemsPerPage;

  // Reset ke halaman pertama saat mode, rentang tanggal, atau jumlah baris berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [activeMode, activeStart, activeEnd, itemsPerPage]);

  // Lookup tren & label periode (untuk mode range, tren tidak dibandingkan antar rentang kustom)
  const { trendMap, labelMap } = useMemo(() => {
    const trendPeriod: RecapPeriod = activeMode === "range" ? "daily" : activeMode;
    const built = buildTrendData(visibleRows, trendPeriod);
    const nextTrend = new Map<string, number>();
    const nextLabel = new Map<string, string>();

    for (const item of built) {
      nextTrend.set(item.periode, item.deltaLaba);
      nextLabel.set(item.periode, item.label);
    }

    return { trendMap: nextTrend, labelMap: nextLabel };
  }, [visibleRows, activeMode]);

  const paginatedRows = useMemo(
    () => visibleRows.slice(startIdx, startIdx + itemsPerPage),
    [visibleRows, startIdx, itemsPerPage]
  );

  const totals = useMemo(() => {
    return visibleRows.reduce(
      (acc, row) => {
        acc.tx += Number(row.jumlah_transaksi) || 0;
        acc.income += Number(row.pemasukan) || 0;
        acc.bahan += Number(row.pengeluaran_bahan_harian) || 0;
        acc.perlengkapan += Number(row.pengeluaran_perlengkapan) || 0;
        acc.keluar += Number(row.total_pengeluaran) || 0;
        acc.bersih += Number(row.selisih_bersih) || 0;
        return acc;
      },
      { tx: 0, income: 0, bahan: 0, perlengkapan: 0, keluar: 0, bersih: 0 }
    );
  }, [visibleRows]);

  const startItem = visibleRows.length === 0 ? 0 : startIdx + 1;
  const endItem = Math.min(safePage * itemsPerPage, visibleRows.length);

  const periodLabelText =
    activeMode === "daily"
      ? "Harian"
      : activeMode === "weekly"
      ? "Mingguan"
      : activeMode === "monthly"
      ? "Bulanan"
      : "Range";

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden text-xs print:break-inside-avoid">
      {/* Header tabel + switcher mode + indikator halaman */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Tabel Rekap Keuangan ({periodLabelText})
          </h3>
          <p className="text-[11px] text-slate-500">
            Pemasukan, pengeluaran bahan harian, perlengkapan, laba kotor, dan tren.
          </p>
        </div>

        <button
  type="button"
  onClick={() =>
    exportRecapToExcel({
      rows: visibleRows,
      mode: activeMode,
      rangeStart: activeStart,
      rangeEnd: activeEnd,
    })
  }
  disabled={visibleRows.length === 0}
  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer print:hidden"
>
  <Download className="w-3.5 h-3.5 text-emerald-700" />
  <span>Export Excel</span>
</button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 print:hidden">
            {MODE_OPTIONS.map((opt) => {
              const active = activeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMode(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums print:hidden">
            Hal {safePage} / {totalPages}
          </span>
        </div>
      </div>

      {/* Input tanggal khusus mode Range */}
      {activeMode === "range" && (
        <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center gap-2.5 text-[11px] print:hidden">
          <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
            <span>Dari</span>
            <input
              type="date"
              value={activeStart}
              onChange={(e) => handleStartChange(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:outline-none focus:border-blue-500"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
            <span>Sampai</span>
            <input
              type="date"
              value={activeEnd}
              onChange={(e) => handleEndChange(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:outline-none focus:border-blue-500"
            />
          </label>
          {(activeStart || activeEnd) && (
            <button
              type="button"
              onClick={() => {
                handleStartChange("");
                handleEndChange("");
              }}
              className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
            >
              Reset tanggal
            </button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse text-xs">
          <colgroup>
            <col className="w-12" />
            <col className="w-28" />
            <col className="w-20" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-32" />
          </colgroup>
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200/80 text-slate-600 font-semibold text-[11px]">
              <th className="py-2.5 px-3">No</th>
              <th className="py-2.5 px-3">Periode</th>
              <th className="py-2.5 px-3 text-right">Transaksi</th>
              <th className="py-2.5 px-3 text-right">Pemasukan</th>
              <th className="py-2.5 px-3 text-right">Bahan Harian</th>
              <th className="py-2.5 px-3 text-right">Perlengkapan</th>
              <th className="py-2.5 px-3 text-right">Total Keluar</th>
              <th className="py-2.5 px-3 text-right">Laba Kotor</th>
              <th className="py-2.5 px-3 text-right">Tren</th>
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
                const income = Number(row.pemasukan) || 0;
                const bahan = Number(row.pengeluaran_bahan_harian) || 0;
                const perlengkapan = Number(row.pengeluaran_perlengkapan) || 0;
                const totalKeluar = Number(row.total_pengeluaran) || 0;
                const bersih = Number(row.selisih_bersih) || 0;
                const delta = trendMap.get(row.periode) ?? 0;
                const periodLabel = labelMap.get(row.periode) || row.periode;
                const rowNumber = startIdx + idx + 1;

                return (
                  <tr
                    key={row.periode}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-3 text-slate-400 font-medium tabular-nums">
                      {rowNumber}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {periodLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right text-purple-700 font-medium tabular-nums">
                      {row.jumlah_transaksi}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right whitespace-nowrap tabular-nums ${
                        income > 0 ? "font-semibold text-blue-600" : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(income)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right whitespace-nowrap tabular-nums ${
                        bahan > 0 ? "font-medium text-slate-700" : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(bahan)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right whitespace-nowrap tabular-nums ${
                        perlengkapan > 0 ? "font-medium text-slate-700" : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(perlengkapan)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right whitespace-nowrap tabular-nums ${
                        totalKeluar > 0
                          ? "font-semibold text-rose-600"
                          : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(totalKeluar)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold whitespace-nowrap tabular-nums ${
                        bersih > 0
                          ? "text-teal-700"
                          : bersih < 0
                          ? "text-rose-600"
                          : "text-slate-500"
                      }`}
                    >
                      {formatRupiah(bersih)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                      {activeMode === "range" || delta === 0 ? (
                        <span className="text-[11px] text-slate-400">-</span>
                      ) : delta > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700">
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
          {visibleRows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800 tabular-nums">
                <td className="py-2.5 px-3" colSpan={2}>
                  Total ({visibleRows.length})
                </td>
                <td className="py-2.5 px-3 text-right text-purple-700">{totals.tx}</td>
                <td className="py-2.5 px-3 text-right text-blue-600 whitespace-nowrap">
                  {formatRupiah(totals.income)}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap">
                  {formatRupiah(totals.bahan)}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap">
                  {formatRupiah(totals.perlengkapan)}
                </td>
                <td className="py-2.5 px-3 text-right text-rose-600 whitespace-nowrap">
                  {formatRupiah(totals.keluar)}
                </td>
                <td
                  className={`py-2.5 px-3 text-right whitespace-nowrap ${
                    totals.bersih > 0
                      ? "text-teal-700"
                      : totals.bersih < 0
                      ? "text-rose-600"
                      : "text-slate-600"
                  }`}
                >
                  {formatRupiah(totals.bersih)}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-400">-</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Footer kontrol navigasi halaman */}
      {visibleRows.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 print:hidden">
          <div className="flex items-center gap-2.5">
            <span>
              <strong className="text-slate-800">
                {startItem}–{endItem}
              </strong>{" "}
              dari <strong className="text-slate-800">{visibleRows.length}</strong>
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