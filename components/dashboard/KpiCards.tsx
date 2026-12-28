"use client";

import React, { useMemo } from "react";
import {
  ShoppingCart,
  CupSoda,
  Wallet,
  Receipt,
  BadgeDollarSign,
} from "lucide-react";

import type { RecapPeriod, RecapRow as BaseRecapRow } from "@/lib/types";

// Periode KPI mencakup harian, mingguan, bulanan, rentang kustom ("range"), dan akumulasi seluruh transaksi ("all")
export type KpiPeriod = RecapPeriod | "all" | "range";
export type { RecapPeriod };

// Tipe baris rekap yang mendukung alias properti dari halaman admin
export type RecapRow = BaseRecapRow & {
  date?: string;
  day?: string;
  periodKey?: string;
  label?: string;
  transactions?: number;
  revenue?: number;
  expense?: number;
};

// Tipe item penjualan per transaksi untuk menghitung jumlah cup
export interface DailySaleItem {
  transactionId?: number;
  date: string; // Format ISO atau YYYY-MM-DD
  quantity: number;
  amount?: number;
}

interface KpiCardsProps {
  rows: RecapRow[];
  saleItems?: DailySaleItem[];
  period?: KpiPeriod;
  /** Tanggal acuan filter (YYYY-MM-DD WIB). Jika kosong, otomatis pakai todayDate. */
  selectedDate?: string;
  /** Tanggal hari ini (YYYY-MM-DD WIB) yang di-inject dari client effect agar aman dari prerender. */
  todayDate?: string;
  /** Tanggal awal rentang kustom (YYYY-MM-DD WIB) untuk mode "range". */
  startDate?: string;
  /** Tanggal akhir rentang kustom (YYYY-MM-DD WIB) untuk mode "range". */
  endDate?: string;
  /** Biaya operasional tambahan opsional (jika ada) untuk dikurangkan pada laba bersih. */
  operatingCost?: number;
}

const TIME_ZONE = "Asia/Jakarta";

// Mengubah Date atau string tanggal menjadi kunci tanggal WIB (YYYY-MM-DD)
function toJakartaDateKey(input: string | Date): string {
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }

  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);

  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${day}`;
}

// Memformat kunci YYYY-MM-DD menjadi format tanggal Indonesia (mis. 18 Des 2026)
function formatIndoDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

// Menggeser tanggal YYYY-MM-DD sejumlah hari tertentu (positif maju, negatif mundur)
function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return toJakartaDateKey(dt);
}

// Memformat angka menjadi mata uang Rupiah tanpa desimal
function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function KpiCards({
  rows = [],
  saleItems = [],
  period = "all",
  selectedDate,
  todayDate,
  startDate,
  endDate,
  operatingCost = 0,
}: KpiCardsProps) {
  const { dateLabel, isTodaySelected, stats } = useMemo(() => {
    const todayKey =
      todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate) ? todayDate : "";

    const anchorKey =
      selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
        ? selectedDate
        : todayKey;
    const isToday = Boolean(todayKey && anchorKey === todayKey);

    const [yearStr, monthStr] = anchorKey ? anchorKey.split("-") : ["", ""];
    const monthStartKey = yearStr && monthStr ? `${yearStr}-${monthStr}-01` : "";
    const weekStartKey = anchorKey ? shiftDateKey(anchorKey, -6) : "";

    let startKey = anchorKey;
    let endKey = anchorKey;
    let rangeLabel = anchorKey
      ? `${formatIndoDate(anchorKey)}`
      : "Memuat tanggal...";

    if (period === "all") {
      rangeLabel = "Sejak awal penjualan";
    } else if (period === "weekly") {
      startKey = weekStartKey;
      endKey = anchorKey;
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)}`
          : "Memuat rentang mingguan...";
    } else if (period === "monthly") {
      startKey = monthStartKey;
      endKey = anchorKey;
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)}`
          : "Memuat rentang bulanan...";
    } else if (period === "range") {
      const rawStart =
        startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : anchorKey;
      const rawEnd =
        endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : rawStart;
      startKey = rawStart <= rawEnd ? rawStart : rawEnd;
      endKey = rawStart <= rawEnd ? rawEnd : rawStart;
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)}`
          : "Pilih rentang tanggal...";
    }

    const inRange = (dateStr: string) => {
      if (period === "all") return true;
      if (!startKey || !endKey) return false;
      const key = toJakartaDateKey(dateStr);
      return key !== "" && key >= startKey && key <= endKey;
    };

    let transactions = 0;
    let revenue = 0;
    let expense = 0;

    for (const row of rows) {
      const rawDate = row.date ?? row.day ?? row.periodKey ?? row.label ?? "";
      if (period !== "all" && (!rawDate || !inRange(rawDate))) continue;
      transactions += Number(row.transactions) || 0;
      revenue += Number(row.revenue) || 0;
      expense += Number(row.expense) || 0;
    }

    let cups = 0;
    for (const item of saleItems) {
      if (period !== "all" && (!item.date || !inRange(item.date))) continue;
      cups += Number(item.quantity) || 0;
    }

    if (transactions === 0) {
      cups = 0;
    }

    const profit = revenue - expense;
    const netProfit = profit - (Number(operatingCost) || 0);

    return {
      dateLabel: rangeLabel,
      isTodaySelected: isToday,
      stats: { transactions, cups, revenue, expense, profit, netProfit },
    };
  }, [rows, saleItems, period, selectedDate, todayDate, startDate, endDate, operatingCost]);

  const suffix =
    period === "all"
      ? "keseluruhan"
      : period === "daily"
      ? isTodaySelected
        ? "hari ini"
        : "tanggal ini"
      : period === "weekly"
      ? "minggu ini"
      : period === "range"
      ? "rentang ini"
      : "bulan ini";

  const cards = [
    {
      label: `Transaksi ${suffix}`,
      value: String(stats.transactions),
      icon: ShoppingCart,
      iconWrap: "bg-purple-50 text-purple-600",
      valueClass: "text-purple-700",
    },
    {
      label: `Cups ${suffix}`,
      value: `${stats.cups} cup`,
      icon: CupSoda,
      iconWrap: "bg-amber-50 text-amber-500",
      valueClass: "text-amber-600",
    },
    {
      label: `Pendapatan ${suffix}`,
      value: formatRupiah(stats.revenue),
      icon: Wallet,
      iconWrap: "bg-blue-50 text-blue-600",
      valueClass: "text-blue-600",
    },
    {
      label: `Pengeluaran ${suffix}`,
      value: formatRupiah(stats.expense),
      icon: Receipt,
      iconWrap: "bg-rose-50 text-rose-500",
      valueClass: "text-rose-600",
    },
    {
      label: `Laba bersih ${suffix}`,
      value: formatRupiah(stats.netProfit),
      icon: BadgeDollarSign,
      iconWrap: "bg-teal-50 text-teal-600",
      valueClass: stats.netProfit >= 0 ? "text-teal-700" : "text-rose-600",
    },
  ];

  return (
    <section className="space-y-3">
      {/* Label rentang tanggal WIB aktif */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">{dateLabel}</span>
      </div>

      {/* Grid 5 kartu metrik KPI */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 print:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-2.5 min-w-0 rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 sm:px-3 sm:py-3 shadow-2xs print:break-inside-avoid"
            >
              <div
                className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${card.iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 w-full">
                <p
                  className="truncate text-[11px] text-slate-500"
                  title={card.label}
                >
                  {card.label}
                </p>
                <p
                  className={`mt-0.5 truncate text-sm font-bold tabular-nums ${card.valueClass}`}
                  title={card.value}
                >
                  {card.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}