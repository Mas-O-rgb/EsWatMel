"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatExpenseCategory, formatRupiah } from "@/lib/formatters";
import { Expense } from "@/lib/types";

interface RecentSaleRow {
  id: number;
  payment_method: string;
  total_amount: number;
  sold_at: string;
  note: string | null;
}

export default function RecentActivityPanels() {
  const [recentSales, setRecentSales] = useState<RecentSaleRow[]>([]);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRecentActivity = useCallback(async () => {
    setLoading(true);
    try {
      const [salesRes, expensesRes] = await Promise.all([
        supabase
          .from("transactions")
          .select("id, payment_method, total_amount, sold_at, note")
          .order("sold_at", { ascending: false })
          .limit(15),
        supabase
          .from("expenses")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(15),
      ]);

      if (!salesRes.error && salesRes.data) {
        setRecentSales(salesRes.data as RecentSaleRow[]);
      }
      if (!expensesRes.error && expensesRes.data) {
        setRecentExpenses(expensesRes.data as Expense[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecentActivity();
  }, [loadRecentActivity]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
          Riwayat Aktivitas Terbaru
        </h2>
        <button
          type="button"
          onClick={loadRecentActivity}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Muat ulang</span>
        </button>
      </div>

      {loading && recentSales.length === 0 && recentExpenses.length === 0 ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-rose-600" />
          <span>Memuat riwayat transaksi & pengeluaran...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Riwayat penjualan terbaru */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
            <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-3">
              Riwayat Penjualan Terbaru
            </h3>
            {recentSales.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada transaksi penjualan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentSales.map((sale) => (
                  <div
                    key={sale.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 uppercase">
                        {sale.payment_method}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {sale.note ||
                          new Date(sale.sold_at).toLocaleString("id-ID", {
                            timeZone: "Asia/Jakarta",
                          })}
                      </p>
                    </div>
                    <span className="font-extrabold text-rose-600 shrink-0 tabular-nums">
                      {formatRupiah(Number(sale.total_amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Riwayat pengeluaran terbaru */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
            <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-3">
              Riwayat Pengeluaran Terbaru
            </h3>
            {recentExpenses.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada pengeluaran tercatat.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{exp.item_name}</p>
                      <p className="text-xs text-slate-500">
                        {formatExpenseCategory(exp.category)} • {exp.expense_date}
                      </p>
                    </div>
                    <span className="font-extrabold text-emerald-700 shrink-0 tabular-nums">
                      {formatRupiah(Number(exp.amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}