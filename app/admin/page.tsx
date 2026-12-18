"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, Menu, Printer, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Product, RecapPeriod, RecapRow } from "@/lib/types";
import AdminSidebar, { AdminSection } from "@/components/layout/AdminSidebar";
import KpiCards, { DailySaleItem } from "@/components/dashboard/KpiCards";
import TrendLineChart, { TrendMode } from "@/components/dashboard/TrendLineChart";
import PaymentMethodChart, { PaymentStatItem } from "@/components/dashboard/PaymentMethodChart";
import CashflowChart from "@/components/dashboard/CashflowChart";
import RecapTable from "@/components/dashboard/RecapTable";
import ProductManager from "@/components/admin/ProductManager";
import TopProductsChart, { TopProductsSaleEntry } from "@/components/dashboard/TopProductsChart";
import DailyLedgerManager from "@/components/admin/DailyLedgerManager";

// Tipe data mentah item transaksi dari tabel Supabase `transaction_items`
interface RawTransactionItem {
  transaction_id: number;
  product_id: number;
  quantity: number;
  subtotal: number;
}

// Tipe data mentah transaksi utama dari tabel Supabase `transactions`
interface RawTransaction {
  id?: number;
  total_amount: number;
  payment_method: string;
  sold_at: string;
}

// Tipe data mentah pengeluaran dari tabel Supabase `expenses`
interface RawExpense {
  category: "bahan_harian" | "perlengkapan";
  amount: number;
  expense_date: string;
}

// Mengelompokkan tanggal ke kunci periode harian, mingguan (Senin), atau bulanan (WIB)
function getJakartaPeriodKey(dateInput: string, period: RecapPeriod): string {
  const dateObj =
    dateInput.length === 10 ? new Date(`${dateInput}T00:00:00+07:00`) : new Date(dateInput);
  const jakartaStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);

  if (period === "daily") return jakartaStr;
  if (period === "weekly") return `${jakartaStr.slice(0, 7)}-01`;
  if (period === "monthly") return `${jakartaStr.slice(0, 31)}-01`;

  // Hitung tanggal hari Senin pada pekan yang sama
  const [y, m, d] = jakartaStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  return utcDate.toISOString().slice(0, 10);
}

export default function AdminPage() {
  const router = useRouter();

  // State identitas admin, navigasi sidebar, filter grafik, dan data dashboard
  const [adminName, setAdminName] = useState<string>("Admin");
  const [userId, setUserId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [period, setPeriod] = useState<RecapPeriod>("daily");
  const [trendMode, setTrendMode] = useState<TrendMode>("pendapatan");
  const [transactions, setTransactions] = useState<RawTransaction[]>([]);
  const [expenses, setExpenses] = useState<RawExpense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [rawItems, setRawItems] = useState<RawTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Mengambil data transaksi, pengeluaran, produk, dan item transaksi dari Supabase
  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, expRes, prodRes, itemsRes] = await Promise.all([
        supabase.from("transactions").select("id, total_amount, payment_method, sold_at"),
        supabase.from("expenses").select("category, amount, expense_date"),
        supabase.from("products").select("*").order("id", { ascending: true }),
        supabase
          .from("transaction_items")
          .select("transaction_id, product_id, quantity, subtotal"),
      ]);

      if (!txRes.error && txRes.data) {
        setTransactions(txRes.data as RawTransaction[]);
      }
      if (!expRes.error && expRes.data) {
        setExpenses(expRes.data as RawExpense[]);
      }
      if (!prodRes.error && prodRes.data) {
        setProducts(prodRes.data as Product[]);
      }
      if (!itemsRes.error && itemsRes.data) {
        setRawItems(itemsRes.data as RawTransactionItem[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const totalCups = useMemo(() => {
    const validTxIds = new Set<number>();
    for (const tx of transactions) {
      if (typeof tx.id === "number") {
        validTxIds.add(tx.id);
      }
    }

    return rawItems.reduce((sum, item) => {
      if (!validTxIds.has(Number(item.transaction_id))) return sum;
      return sum + (Number(item.quantity) || 0);
    }, 0);
  }, [rawItems, transactions]);

  // Memuat identitas sesi dari sessionStorage dan mengambil data awal saat halaman dibuka
  useEffect(() => {
    const cachedName = sessionStorage.getItem("userName");
    const cachedId = sessionStorage.getItem("userId");
    if (cachedName) setAdminName(cachedName);
    if (cachedId) setUserId(cachedId);
    loadAdminData();
  }, [loadAdminData]);

  // Mengagregasi pemasukan dan pengeluaran per periode untuk KPI, grafik, dan tabel rekap
  const recapRows: RecapRow[] = useMemo(() => {
    const map = new Map<string, RecapRow>();

    const ensureRow = (key: string): RecapRow => {
      let existing = map.get(key);
      if (!existing) {
        existing = {
          periode: key,
          jumlah_transaksi: 0,
          pemasukan: 0,
          pengeluaran_bahan_harian: 0,
          pengeluaran_perlengkapan: 0,
          total_pengeluaran: 0,
          selisih_bersih: 0,
        };
        map.set(key, existing);
      }
      return existing;
    };

    for (const tx of transactions) {
      const key = getJakartaPeriodKey(tx.sold_at, period);
      const row = ensureRow(key);
      row.jumlah_transaksi += 1;
      row.pemasukan += Number(tx.total_amount) || 0;
    }

    for (const exp of expenses) {
      const key = getJakartaPeriodKey(exp.expense_date, period);
      const row = ensureRow(key);
      const amt = Number(exp.amount) || 0;
      if (exp.category === "bahan_harian") {
        row.pengeluaran_bahan_harian += amt;
      } else {
        row.pengeluaran_perlengkapan += amt;
      }
      row.total_pengeluaran += amt;
    }

    return Array.from(map.values())
      .map((row) => ({
        ...row,
        selisih_bersih: row.pemasukan - row.total_pengeluaran,
      }))
      .sort((a, b) => b.periode.localeCompare(a.periode));
  }, [transactions, expenses, period]);

  // Menghitung jumlah transaksi dan nominal berdasarkan metode pembayaran
  const paymentStats: PaymentStatItem[] = useMemo(() => {
    const statsMap = new Map<string, { count: number; amount: number }>([
      ["tunai", { count: 0, amount: 0 }],
      ["qris", { count: 0, amount: 0 }],
      ["transfer", { count: 0, amount: 0 }],
    ]);

    for (const tx of transactions) {
      const key = (tx.payment_method || "tunai").toLowerCase();
      const target = statsMap.get(key) || { count: 0, amount: 0 };
      target.count += 1;
      target.amount += Number(tx.total_amount) || 0;
      statsMap.set(key, target);
    }

    return [
      {
        method: "tunai",
        label: "Tunai",
        count: statsMap.get("tunai")?.count || 0,
        amount: statsMap.get("tunai")?.amount || 0,
        color: "#22c55e",
      },
      {
        method: "qris",
        label: "QRIS",
        count: statsMap.get("qris")?.count || 0,
        amount: statsMap.get("qris")?.amount || 0,
        color: "#f59e0b",
      },
      {
        method: "transfer",
        label: "Transfer",
        count: statsMap.get("transfer")?.count || 0,
        amount: statsMap.get("transfer")?.amount || 0,
        color: "#0ea5e9",
      },
    ];
  }, [transactions]);

  // Mengambil data penjualan kasir murni dari tabel `transaction_items` dan `transactions`
  const topProductEntries: TopProductsSaleEntry[] = useMemo(() => {
    const txDateMap = new Map<number, string>();
    for (const tx of transactions) {
      if (typeof tx.id === "number" && tx.sold_at) {
        txDateMap.set(tx.id, tx.sold_at.slice(0, 10));
      }
    }

    const entries: TopProductsSaleEntry[] = [];
    for (const item of rawItems) {
      const dateStr = txDateMap.get(Number(item.transaction_id));
      if (!dateStr) continue;

      entries.push({
        product_id: Number(item.product_id),
        date: dateStr,
        quantity: Number(item.quantity) || 0,
        txCount: 1,
      });
    }

    return entries;
  }, [rawItems, transactions]);

  // Menghapus sesi lokal dan kembali ke halaman pemilihan akun
  const handleLogout = () => {
    sessionStorage.removeItem("userRole");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userId");
    router.push("/");
    router.refresh();
  };

  const headerTitle =
    activeSection === "overview"
      ? "Ringkasan & Grafik"
      : activeSection === "recap"
      ? "Tabel Rekap Keuangan"
      : activeSection === "ledger"
      ? "Catatan Harian"
      : "Varian Es WatMel";

    // Memetakan tiap item penjualan ke tanggal transaksi (sold_at) agar KpiCards bisa menghitung cup hari ini
  const dailySaleItems: DailySaleItem[] = useMemo(() => {
    // Sesuaikan nama state transaksi & item jika di file kamu bernama lain
    const txMap = new Map<number, string>();
    for (const tx of transactions ?? []) {
      if (typeof tx.id === "number" && tx.sold_at) {
        txMap.set(tx.id, tx.sold_at);
      }
    }

    const list: DailySaleItem[] = [];
    for (const item of rawItems ?? []) {
      const txId = Number(item.transaction_id);
      const soldAt = txMap.get(txId);
      if (!soldAt) continue;

      list.push({
        transactionId: txId,
        date: soldAt,
        quantity: Number(item.quantity) || 0,
        amount: Number(item.subtotal) || 0,
      });
    }

    return list;
  }, [transactions, rawItems]);

  return (
    <div className="min-h-screen flex bg-slate-50/90 text-slate-800">
      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        adminName={adminName}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onGoToKasir={() => router.push("/kasir")}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header atas halaman admin */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu sidebar"
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  {headerTitle}
                </h1>
                <p className="text-[11px] text-slate-500 truncate">Dashboard Admin Es WatMel</p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {/* Konten utama sesuai menu sidebar yang dipilih */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-3.5 bg-white">
          {loading && transactions.length === 0 && expenses.length === 0 && products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-rose-600" />
              <p className="text-xs sm:text-sm text-slate-500">Memuat data dashboard admin...</p>
            </div>
          ) : activeSection === "overview" ? (
            <>
              {/* Kontrol filter periode dan cetak laporan */}
              <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>Filter periode</span>
                  </div>

                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 shadow-2xs">
                    {(
                      [
                        { id: "daily", label: "Harian" },
                        { id: "weekly", label: "Mingguan" },
                        { id: "monthly", label: "Bulanan" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPeriod(tab.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                          period === tab.id
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Laporan</span>
                </button>
              </div>

              {/* Ringkasan kartu KPI */}
              <KpiCards
                rows={recapRows}
                saleItems={dailySaleItems}
                period={period} // "daily" | "weekly" | "monthly"
              />

              {/* Pilihan mode grafik tren garis */}
              <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                {(
                  [
                    { id: "pendapatan", label: "Pendapatan" },
                    { id: "pengeluaran", label: "Pengeluaran" },
                    { id: "perbandingan", label: "Perbandingan" },
                  ] as const
                ).map((modeItem) => {
                  const active = trendMode === modeItem.id;
                  return (
                    <button
                      key={modeItem.id}
                      type="button"
                      onClick={() => setTrendMode(modeItem.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {modeItem.label}
                    </button>
                  );
                })}
              </div>

              {/* Grafik tren garis utama */}
              <TrendLineChart rows={recapRows} period={period} mode={trendMode} />

              {/* Grid grafik bawah: metode pembayaran, arus kas, dan top products */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <PaymentMethodChart items={paymentStats} />
                <CashflowChart rows={recapRows} period={period} />
              </div>

              <TopProductsChart
                entries={topProductEntries}
                catalogProducts={products}
                maxProducts={6}
              />
            </>
          ) : activeSection === "recap" ? (
            <RecapTable rows={recapRows} period={period} />
          ) : activeSection === "ledger" ? (
            <DailyLedgerManager userId={userId} onSuccess={loadAdminData} />
          ) : (
            <ProductManager products={products} onRefresh={loadAdminData} />
          )}
        </main>
      </div>
    </div>
  );
}