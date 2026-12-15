"use client";

import React, { useMemo } from "react";
import { CupSoda, Receipt, ShoppingCart, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { RecapRow } from "@/lib/types";

interface KpiCardsProps {
  rows: RecapRow[];
  totalCups?: number;
}

export default function KpiCards({ rows, totalCups = 0 }: KpiCardsProps) {
  const { totalTransactions, totalIncome, totalExpense, grossProfit } = useMemo(() => {
    let txCount = 0;
    let income = 0;
    let expense = 0;

    for (const r of rows) {
      txCount += Number(r.jumlah_transaksi) || 0;
      income += Number(r.pemasukan) || 0;
      expense += Number(r.total_pengeluaran) || 0;
    }

    return {
      totalTransactions: txCount,
      totalIncome: income,
      totalExpense: expense,
      grossProfit: income - expense,
    };
  }, [rows]);

  const cards = [
    {
      label: "Total transaksi",
      value: totalTransactions.toLocaleString("id-ID"),
      icon: ShoppingCart,
      iconBg: "bg-purple-50 text-purple-600",
      valueColor: "text-purple-700",
    },
    {
      label: "Total cups",
      value: `${Number(totalCups || 0).toLocaleString("id-ID")} cup`,
      icon: CupSoda,
      iconBg: "bg-amber-50 text-amber-600",
      valueColor: "text-amber-700",
    },
    {
      label: "Total pendapatan",
      value: formatRupiah(totalIncome),
      icon: Wallet,
      iconBg: "bg-sky-50 text-sky-600",
      valueColor: "text-sky-700",
    },
    {
      label: "Total pengeluaran",
      value: formatRupiah(totalExpense),
      icon: Receipt,
      iconBg: "bg-rose-50 text-rose-600",
      valueColor: "text-rose-600",
    },
    {
      label: "Laba kotor",
      value: formatRupiah(grossProfit),
      icon: Wallet,
      iconBg: "bg-emerald-50 text-emerald-600",
      valueColor: grossProfit < 0 ? "text-rose-600" : "text-emerald-700",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white rounded-xl border border-slate-200/90 px-3 py-2.5 shadow-2xs flex items-center gap-2.5 min-w-0 hover:border-slate-300 transition"
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
            >
              <Icon className="w-4 h-4" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-slate-500 leading-tight truncate">
                {card.label}
              </p>
              <p
                className={`text-xs sm:text-sm font-extrabold tracking-tight tabular-nums leading-snug mt-0.5 truncate ${card.valueColor}`}
                title={card.value}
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