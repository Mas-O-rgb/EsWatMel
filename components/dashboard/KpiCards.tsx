"use client";

import React, { useMemo } from "react";
import {
  ShoppingCart,
  CupSoda,
  Wallet,
  Receipt,
  PiggyBank,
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
  /** Callback opsional bila toggle periode dirender langsung di dalam KpiCards. */
  onPeriodChange?: (period: KpiPeriod) => void;
}

const TIME_ZONE = "Asia/Jakarta";

// Mengubah Date atau string tanggal menjadi kunci tanggal WIB (YYYY-MM-DD)
function toJakartaDateKey(input: string | Date): string {
  if (typeof input === "string") {
    const trimmed = input.trim();
    // Jika sudah berformat YYYY-MM-DD, kembalikan langsung agar tidak bergeser zona waktu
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
  period = "daily",
  selectedDate,
  todayDate,
  startDate,
  endDate,
  operatingCost = 0,
  onPeriodChange,
}: KpiCardsProps) {
  const { badgeLabel, dateLabel, subtitle, isTodaySelected, stats } = useMemo(() => {
    // Gunakan todayDate dari parent (hasil useEffect di client) agar tidak memanggil new Date() saat prerender
    const todayKey =
      todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate) ? todayDate : "";

    // Pakai tanggal pilihan user jika valid, jika tidak fallback ke todayKey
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
    let badge = "Per Hari";
    let rangeLabel = anchorKey ? `${formatIndoDate(anchorKey)} (WIB)` : "Memuat tanggal...";
    let sub = !anchorKey
      ? "Menyinkronkan zona waktu WIB"
      : isToday
      ? "Khusus tanggal hari ini"
      : `Khusus tanggal ${formatIndoDate(anchorKey)}`;

    if (period === "all") {
      // Mode "all": hitung seluruh transaksi & pengeluaran dari awal operasional tanpa batas tanggal
      badge = "Semua Waktu";
      rangeLabel = "Sejak awal penjualan";
      sub = "Akumulasi seluruh transaksi";
    } else if (period === "weekly") {
      // Mode "weekly": jendela 7 hari kalender WIB hingga tanggal acuan
      startKey = weekStartKey;
      endKey = anchorKey;
      badge = "Mingguan";
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)} (WIB)`
          : "Memuat rentang mingguan...";
      sub = isToday ? "7 hari terakhir" : "7 hari hingga tanggal dipilih";
    } else if (period === "monthly") {
      // Mode "monthly": awal bulan berjalan WIB hingga tanggal acuan
      startKey = monthStartKey;
      endKey = anchorKey;
      badge = "Bulanan";
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)} (WIB)`
          : "Memuat rentang bulanan...";
      sub = isToday ? "Akumulasi bulan berjalan" : "Akumulasi hingga tanggal dipilih";
    } else if (period === "range") {
      // Mode "range": normalisasi urutan start/end agar tetap valid bila user memilih terbalik
      const rawStart =
        startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : anchorKey;
      const rawEnd =
        endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : rawStart;
      startKey = rawStart <= rawEnd ? rawStart : rawEnd;
      endKey = rawStart <= rawEnd ? rawEnd : rawStart;
      badge = "Rentang";
      rangeLabel =
        startKey && endKey
          ? `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)} (WIB)`
          : "Pilih rentang tanggal...";
      sub = "Akumulasi rentang tanggal dipilih";
    }

    // Cek apakah tanggal berada dalam rentang aktif (selalu true jika mode "all")
    const inRange = (dateStr: string) => {
      if (period === "all") return true;
      if (!startKey || !endKey) return false;
      const key = toJakartaDateKey(dateStr);
      return key !== "" && key >= startKey && key <= endKey;
    };

    let transactions = 0;
    let revenue = 0;
    let expense = 0;

    // Akumulasi metrik transaksi, pendapatan, dan pengeluaran dari baris rekap harian
    for (const row of rows) {
      const rawDate = row.date ?? row.day ?? row.periodKey ?? row.label ?? "";
      if (period !== "all" && (!rawDate || !inRange(rawDate))) continue;
      transactions += Number(row.transactions) || 0;
      revenue += Number(row.revenue) || 0;
      expense += Number(row.expense) || 0;
    }

    // Akumulasi total cup dari item penjualan pada rentang yang sama
    let cups = 0;
    for (const item of saleItems) {
      if (period !== "all" && (!item.date || !inRange(item.date))) continue;
      cups += Number(item.quantity) || 0;
    }

    // Cegah cup nyangkut jika memang tidak ada transaksi di rentang tersebut
    if (transactions === 0) {
      cups = 0;
    }

    const profit = revenue - expense;
    const netProfit = profit - (Number(operatingCost) || 0);

    return {
      badgeLabel: badge,
      dateLabel: rangeLabel,
      subtitle: sub,
      isTodaySelected: isToday,
      stats: { transactions, cups, revenue, expense, profit, netProfit },
    };
  }, [rows, saleItems, period, selectedDate, todayDate, startDate, endDate, operatingCost]);

  // Label akhiran kartu mengikuti periode aktif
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
      label: `Laba kotor ${suffix}`,
      value: formatRupiah(stats.profit),
      icon: PiggyBank,
      iconWrap: "bg-emerald-50 text-emerald-600",
      valueClass: stats.profit >= 0 ? "text-emerald-600" : "text-rose-600",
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
      {/* Baris informasi badge periode & rentang tanggal WIB */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white">
            {badgeLabel}
          </span>
          <span className="text-sm font-medium text-slate-700">{dateLabel}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Toggle periode opsional (otomatis tersembunyi jika parent tidak mengirim onPeriodChange) */}
          {onPeriodChange && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              {(
                [
                  { id: "daily", label: "Harian" },
                  { id: "weekly", label: "Mingguan" },
                  { id: "monthly", label: "Bulanan" },
                  { id: "range", label: "Range" },
                  { id: "all", label: "Semua" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPeriodChange(item.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                    period === item.id
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
          <span className="text-xs text-slate-400">{subtitle}</span>
        </div>
      </div>

      {/* Grid 6 kartu metrik KPI: 2 kolom di HP, 3 di tablet, 6 di desktop lebar */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0 rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 sm:px-3.5 sm:py-3.5 shadow-2xs"
            >
              <div
                className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${card.iconWrap}`}
              >
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 w-full">
                <p
                  className="truncate text-[11px] sm:text-xs text-slate-500"
                  title={card.label}
                >
                  {card.label}
                </p>
                <p
                  className={`mt-0.5 truncate text-sm sm:text-base font-bold tabular-nums ${card.valueClass}`}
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