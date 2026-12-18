"use client";

import React, { useMemo } from "react";
import {
  ShoppingCart,
  CupSoda,
  Wallet,
  Receipt,
  PiggyBank,
} from "lucide-react";

import type { RecapPeriod, RecapRow as BaseRecapRow } from "@/lib/types";

export type KpiPeriod = RecapPeriod;

export type { RecapPeriod };

export type RecapRow = BaseRecapRow & {
  date?: string;
  day?: string;
  periodKey?: string;
  label?: string;
  transactions?: number;
  revenue?: number;
  expense?: number;
};

export interface DailySaleItem {
  transactionId?: number;
  date: string; // ISO atau YYYY-MM-DD
  quantity: number;
  amount?: number;
}

interface KpiCardsProps {
  rows: RecapRow[];
  totalCups?: number;
  saleItems?: DailySaleItem[];
  period?: KpiPeriod;
  onPeriodChange?: (period: KpiPeriod) => void;
}

const TIME_ZONE = "Asia/Jakarta";

function toJakartaDateKey(input: string | Date): string {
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

function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return toJakartaDateKey(dt);
}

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
  onPeriodChange,
}: KpiCardsProps) {
  const { badgeLabel, dateLabel, subtitle, stats } = useMemo(() => {
    const todayKey = toJakartaDateKey(new Date());
    const [yearStr, monthStr] = todayKey.split("-");
    const monthStartKey = `${yearStr}-${monthStr}-01`;
    const weekStartKey = shiftDateKey(todayKey, -6);

    let startKey = todayKey;
    let endKey = todayKey;
    let badge = "Per Hari";
    let rangeLabel = `${formatIndoDate(todayKey)} (WIB)`;
    let sub = "Khusus tanggal hari ini";

    if (period === "weekly") {
      startKey = weekStartKey;
      endKey = todayKey;
      badge = "Mingguan";
      rangeLabel = `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)} (WIB)`;
      sub = "7 hari terakhir";
    } else if (period === "monthly") {
      startKey = monthStartKey;
      endKey = todayKey;
      badge = "Bulanan";
      rangeLabel = `${formatIndoDate(startKey)} – ${formatIndoDate(endKey)} (WIB)`;
      sub = "Akumulasi bulan berjalan";
    }

    const inRange = (dateStr: string) => {
      const key = toJakartaDateKey(dateStr);
      return key !== "" && key >= startKey && key <= endKey;
    };

    let transactions = 0;
    let revenue = 0;
    let expense = 0;

    for (const row of rows) {
      const rawDate = row.date ?? row.day ?? row.periodKey ?? row.label ?? "";
      if (!rawDate || !inRange(rawDate)) continue;
      transactions += Number(row.transactions) || 0;
      revenue += Number(row.revenue) || 0;
      expense += Number(row.expense) || 0;
    }

    let cups = 0;
    for (const item of saleItems) {
      if (!inRange(item.date)) continue;
      cups += Number(item.quantity) || 0;
    }

    const profit = revenue - expense;

    return {
      badgeLabel: badge,
      dateLabel: rangeLabel,
      subtitle: sub,
      stats: { transactions, cups, revenue, expense, profit },
    };
  }, [rows, saleItems, period]);

  const suffix =
    period === "daily" ? "hari ini" : period === "weekly" ? "minggu ini" : "bulan ini";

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
      valueClass: "text-emerald-600",
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white">
            {badgeLabel}
          </span>
          <span className="text-sm font-medium text-slate-700">{dateLabel}</span>
        </div>

        <div className="flex items-center gap-3">
          {onPeriodChange && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              {(
                [
                  { id: "daily", label: "Harian" },
                  { id: "weekly", label: "Mingguan" },
                  { id: "monthly", label: "Bulanan" },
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-2xs"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs text-slate-500">{card.label}</p>
                <p className={`mt-0.5 text-lg font-bold tabular-nums ${card.valueClass}`}>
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