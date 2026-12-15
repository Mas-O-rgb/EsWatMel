"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Maximize2, X } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";

export interface TopProductSaleEntry {
  productId: number;
  productName: string;
  soldAt: string;
  quantity: number;
  subtotal: number;
}

export interface ProductCatalogItem {
  id: number | string;
  name: string;
}

export type TopProductMode = "daily_sales" | "weekly_cups" | "revenue";

interface TopProductsChartProps {
  entries: TopProductSaleEntry[];
  catalogProducts?: ProductCatalogItem[];
  maxProducts?: number;
}

const DAY_COLUMNS = [
  { index: 1, label: "Mon" },
  { index: 2, label: "Tue" },
  { index: 3, label: "Wed" },
  { index: 4, label: "Thu" },
  { index: 5, label: "Fri" },
  { index: 6, label: "Sat" },
  { index: 0, label: "Sun" },
] as const;

function getJakartaDayOfWeek(dateStr: string): number {
  const dateObj = new Date(dateStr);
  if (Number.isNaN(dateObj.getTime())) return 1;
  const weekdayShort = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
  }).format(dateObj);

  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekdayShort] ?? 1;
}

export default function TopProductsChart({
  entries,
  catalogProducts = [],
  maxProducts = 6,
}: TopProductsChartProps) {
  const [mode, setMode] = useState<TopProductMode>("daily_sales");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<{
    productName: string;
    dayLabel: string;
    cups: number;
    revenue: number;
    txCount: number;
  } | null>(null);

  const matrixData = useMemo(() => {
    const productTotals = new Map<
      number,
      {
        productId: number;
        productName: string;
        totalCups: number;
        totalRevenue: number;
        byDay: Map<number, { cups: number; revenue: number; txCount: number }>;
      }
    >();

    // Masukkan semua varian dari katalog produk agar tetap terlihat meski belum terjual
    for (const prod of catalogProducts) {
      const pid = Number(prod.id);
      if (!productTotals.has(pid)) {
        productTotals.set(pid, {
          productId: pid,
          productName: prod.name,
          totalCups: 0,
          totalRevenue: 0,
          byDay: new Map(),
        });
      }
    }

    // Akumulasi data penjualan per produk dan per hari (Mon - Sun)
    for (const entry of entries) {
      const pid = Number(entry.productId);
      let prod = productTotals.get(pid);
      if (!prod) {
        prod = {
          productId: pid,
          productName: entry.productName,
          totalCups: 0,
          totalRevenue: 0,
          byDay: new Map(),
        };
        productTotals.set(pid, prod);
      }

      const qty = Number(entry.quantity) || 0;
      const sub = Number(entry.subtotal) || 0;
      const dayIdx = getJakartaDayOfWeek(entry.soldAt);

      prod.totalCups += qty;
      prod.totalRevenue += sub;

      const currentDay = prod.byDay.get(dayIdx) || {
        cups: 0,
        revenue: 0,
        txCount: 0,
      };
      currentDay.cups += qty;
      currentDay.revenue += sub;
      currentDay.txCount += 1;
      prod.byDay.set(dayIdx, currentDay);
    }

    const sortedProducts = Array.from(productTotals.values()).sort((a, b) => {
      if (mode === "revenue") {
        if (b.totalRevenue !== a.totalRevenue) return b.totalRevenue - a.totalRevenue;
      } else {
        if (b.totalCups !== a.totalCups) return b.totalCups - a.totalCups;
      }
      return a.productId - b.productId;
    });

    const visibleProducts = expanded
      ? sortedProducts
      : sortedProducts.slice(0, maxProducts);

    // Hitung nilai maksimum agar hanya sel dengan porsi kuat yang berwarna biru tua
    let maxVal = 0;
    for (const p of visibleProducts) {
      for (const col of DAY_COLUMNS) {
        const cell = p.byDay.get(col.index);
        const metric = mode === "revenue" ? cell?.revenue || 0 : cell?.cups || 0;
        if (metric > maxVal) maxVal = metric;
      }
    }

    const threshold = maxVal > 0 ? maxVal * 0.6 : 0;

    return {
      rows: visibleProducts,
      threshold,
    };
  }, [entries, catalogProducts, maxProducts, mode, expanded]);

  const modeLabel =
    mode === "daily_sales"
      ? "Daily Sales"
      : mode === "weekly_cups"
      ? "Weekly Cups"
      : "Revenue";

  const renderChartContent = (isModal = false) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800">
            Top Products
          </h3>
          {isModal && (
            <p className="text-xs text-slate-500">
              Sebaran penjualan varian Es WatMel per hari ({modeLabel}).
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span>{modeLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {dropdownOpen && (
              <div
                onMouseLeave={() => setDropdownOpen(false)}
                className="absolute right-0 mt-1.5 w-36 rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-30"
              >
                {(
                  [
                    { id: "daily_sales", label: "Daily Sales" },
                    { id: "weekly_cups", label: "Weekly Cups" },
                    { id: "revenue", label: "Revenue" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMode(item.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition cursor-pointer ${
                      mode === item.id
                        ? "bg-blue-50 text-blue-600 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={isModal ? "Tutup tampilan penuh" : "Perbesar grafik Top Products"}
            className="w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center transition cursor-pointer"
          >
            {isModal ? (
              <X className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="min-h-5 flex items-center justify-between text-[11px] text-slate-500">
        {hoveredCell ? (
          <span className="font-medium text-slate-700">
            <strong className="text-blue-600">{hoveredCell.productName}</strong> (
            {hoveredCell.dayLabel}): {hoveredCell.cups} cup •{" "}
            {formatRupiah(hoveredCell.revenue)}
          </span>
        ) : (
          <span>Arahkan kursor ke kotak hari untuk melihat detail penjualan</span>
        )}
        <span className="hidden sm:inline text-slate-400">
          Biru = penjualan tertinggi
        </span>
      </div>

      {matrixData.rows.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Belum ada data produk untuk ditampilkan.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full sm:min-w-[460px] space-y-2.5">
            {matrixData.rows.map((row) => (
              <div
                key={row.productId}
                className="flex items-center gap-4"
              >
                {/* Nama varian produk dengan lebar tetap agar kotak hari rapi seperti grid */}
                <div className="w-36 sm:w-44 shrink-0 truncate">
                  <span
                    title={row.productName}
                    className="text-xs sm:text-sm font-medium text-slate-800"
                  >
                    {row.productName}
                  </span>
                </div>

                {/* 7 kotak hari berukuran proporsional */}
                <div className="flex items-center gap-2">
                  {DAY_COLUMNS.map((col) => {
                    const cell = row.byDay.get(col.index) || {
                      cups: 0,
                      revenue: 0,
                      txCount: 0,
                    };
                    const metric = mode === "revenue" ? cell.revenue : cell.cups;
                    const isHighlighted =
                      metric > 0 &&
                      (matrixData.threshold === 0 || metric >= matrixData.threshold);

                    return (
                      <button
                        key={col.label}
                        type="button"
                        onMouseEnter={() =>
                          setHoveredCell({
                            productName: row.productName,
                            dayLabel: col.label,
                            cups: cell.cups,
                            revenue: cell.revenue,
                            txCount: cell.txCount,
                          })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        aria-label={`${row.productName} ${col.label}: ${cell.cups} cup`}
                        className={`w-10 h-9 sm:w-12 sm:h-10 rounded-lg transition-all cursor-pointer shrink-0 ${
                          isHighlighted
                            ? "bg-blue-600 hover:bg-blue-700 shadow-2xs"
                            : metric > 0
                            ? "bg-blue-200/85 hover:bg-blue-300/85"
                            : "bg-slate-200/75 hover:bg-slate-300/75"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Label hari Mon - Sun sejajar tepat di bawah tiap kotak */}
            <div className="flex items-center gap-4 pt-1">
              <div className="w-36 sm:w-44 shrink-0" />
              <div className="flex items-center gap-2">
                {DAY_COLUMNS.map((col) => (
                  <span
                    key={col.label}
                    className="w-10 sm:w-12 text-center text-[11px] sm:text-xs font-medium text-slate-500 shrink-0"
                  >
                    {col.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5">
        {renderChartContent(false)}
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            {renderChartContent(true)}
          </div>
        </div>
      )}
    </>
  );
}