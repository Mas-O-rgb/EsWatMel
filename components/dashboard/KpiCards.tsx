"use client";

import React from "react";
import { Banknote, Receipt, ShoppingCart, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { RecapRow } from "@/lib/types";

interface KpiCardsProps {
  rows: RecapRow[];
}

export default function KpiCards({ rows }: KpiCardsProps) {
  const totals = rows.reduce(
    (acc, row) => {
      acc.transaksi += Number(row.jumlah_transaksi) || 0;
      acc.pendapatan += Number(row.pemasukan) || 0;
      acc.pengeluaran += Number(row.total_pengeluaran) || 0;
      return acc;
    },
    { transaksi: 0, pendapatan: 0, pengeluaran: 0 }
  );

  const labaKotor = totals.pendapatan - totals.pengeluaran;

  const cards = [
    {
      title: "Total transaksi",
      value: String(totals.transaksi),
      icon: ShoppingCart,
      badgeClass: "bg-purple-100 text-purple-600",
      valueClass: "text-purple-600",
    },
    {
      title: "Total pendapatan",
      value: formatRupiah(totals.pendapatan),
      icon: Banknote,
      badgeClass: "bg-sky-100 text-sky-600",
      valueClass: "text-sky-600",
    },
    {
      title: "Total pengeluaran",
      value: formatRupiah(totals.pengeluaran),
      icon: Receipt,
      badgeClass: "bg-rose-100 text-rose-600",
      valueClass: "text-rose-600",
    },
    {
      title: "Laba kotor",
      value: formatRupiah(labaKotor),
      icon: Wallet,
      badgeClass: "bg-emerald-100 text-emerald-600",
      valueClass: "text-emerald-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 flex items-center gap-4"
          >
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.badgeClass}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">{card.title}</p>
              <p
                className={`text-lg sm:text-xl font-extrabold tracking-tight mt-0.5 truncate ${card.valueClass}`}
              >
                {card.value}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}