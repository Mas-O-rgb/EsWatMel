"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Clock, Loader2, Menu, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatExpenseCategory, formatRupiah } from "@/lib/formatters";
import { Expense, Product } from "@/lib/types";
import KasirSidebar, { KasirTab } from "@/components/layout/KasirSidebar";
import SaleForm from "@/components/forms/SaleForm";
import ExpenseForm from "@/components/forms/ExpenseForm";

interface RecentSaleRow {
  id: number;
  payment_method: string;
  total_amount: number;
  sold_at: string;
  note: string | null;
}

function formatWibClock(date: Date): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date) + " WIB"
  );
}

export default function KasirPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<KasirTab>("pos");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("Kasir WatMel");
  const [clockText, setClockText] = useState<string>("");

  const [products, setProducts] = useState<Product[]>([]);
  const [recentSales, setRecentSales] = useState<RecentSaleRow[]>([]);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  // Jam real-time zona waktu WIB
  useEffect(() => {
    setClockText(formatWibClock(new Date()));
    const interval = setInterval(() => {
      setClockText(formatWibClock(new Date()));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadKasirData = useCallback(async () => {
    setLoading(true);
    try {
      const [productsRes, salesRes, expensesRes] = await Promise.all([
        supabase.from("products").select("*").order("id", { ascending: true }),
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

      if (!productsRes.error && productsRes.data) {
        setProducts(productsRes.data as Product[]);
      }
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
    const cachedName = sessionStorage.getItem("userName");
    const cachedId = sessionStorage.getItem("userId");
    if (cachedName) setUserName(cachedName);
    if (cachedId) setUserId(cachedId);
    loadKasirData();
  }, [loadKasirData]);

  const handleLogout = () => {
    sessionStorage.removeItem("userRole");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userId");
    router.push("/");
    router.refresh();
  };

  const pageTitle =
    activeTab === "pos"
      ? "Kasir"
      : activeTab === "history"
      ? "Riwayat Transaksi"
      : "Pengeluaran";

  return (
    <div
      className={`min-h-screen flex ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50/90 text-slate-800"
      }`}
    >
      {/* Sidebar kiri kasir */}
      <KasirSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />

      {/* Konten kanan */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar judul halaman, waktu WIB, dan profil kasir */}
        <header
          className={`sticky top-0 z-20 border-b backdrop-blur-xs ${
            darkMode
              ? "bg-slate-900/95 border-slate-800"
              : "bg-white/95 border-slate-200/80"
          }`}
        >
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu"
                className="lg:hidden p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate">
                  {pageTitle}
                </h1>
                <p className="text-[11px] text-slate-500 truncate">Es WatMel — Booth Kasir</p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={loadKasirData}
                disabled={loading}
                title="Muat ulang data"
                className="p-2 rounded-xl border border-slate-200/80 hover:bg-slate-50 transition cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
              </button>

              <span className="p-2 rounded-xl text-slate-500 hidden sm:inline-flex">
                <Bell className="w-4 h-4" />
              </span>

              <div className="hidden md:flex flex-col items-end text-right border-l border-slate-200/80 pl-4">
                <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Waktu
                </span>
                <span className="text-xs font-bold tabular-nums">{clockText}</span>
              </div>

              <div className="flex items-center gap-2.5 border-l border-slate-200/80 pl-3 sm:pl-4">
                <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center shrink-0">
                  {userName.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-bold truncate max-w-28">{userName}</p>
                  <p className="text-[10px] text-slate-400">Kasir</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Isi utama sesuai tab sidebar */}
        <main className="flex-1 p-4 sm:p-6">
          {loading && products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-rose-600" />
              <p className="text-xs sm:text-sm text-slate-500">Memuat katalog Es WatMel...</p>
            </div>
          ) : activeTab === "pos" ? (
            <SaleForm
              products={products}
              userId={userId}
              onSuccess={loadKasirData}
              darkMode={darkMode}
            />
          ) : activeTab === "expenses" ? (
            <div className="max-w-2xl">
              <ExpenseForm userId={userId} onSuccess={loadKasirData} />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
                <h2 className="text-sm sm:text-base font-bold text-slate-800 mb-3">
                  Riwayat Penjualan Terbaru
                </h2>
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
                        <span className="font-extrabold text-rose-600 shrink-0">
                          {formatRupiah(Number(sale.total_amount))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
                <h2 className="text-sm sm:text-base font-bold text-slate-800 mb-3">
                  Riwayat Pengeluaran Terbaru
                </h2>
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
                        <span className="font-extrabold text-emerald-700 shrink-0">
                          {formatRupiah(Number(exp.amount))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}