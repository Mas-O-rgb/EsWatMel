"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Menu, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Product, RecapPeriod, RecapRow } from "@/lib/types";
import AdminSidebar, { AdminSection } from "@/components/layout/AdminSidebar";
import KpiCards, { DailySaleItem, KpiPeriod } from "@/components/dashboard/KpiCards";
import TrendLineChart, { TrendMode } from "@/components/dashboard/TrendLineChart";
import PaymentMethodChart, { PaymentStatItem } from "@/components/dashboard/PaymentMethodChart";
import CashflowChart from "@/components/dashboard/CashflowChart";
import RecapTable, { RecapTableMode } from "@/components/dashboard/RecapTable";
import ProductManager from "@/components/admin/ProductManager";
import TopProductsChart, { TopProductsSaleEntry } from "@/components/dashboard/TopProductsChart";
import DailyExpenseDetail from "@/components/admin/DailyExpenseDetail";
import DailySalesDetail from "@/components/admin/DailySalesDetail";
import DashboardFilterBar from "@/components/dashboard/DashboardFilterBar";

interface RawTransactionItem {
  transaction_id: number;
  product_id: number;
  quantity: number;
  subtotal: number;
}

interface RawTransaction {
  id?: number;
  total_amount: number;
  payment_method: string;
  sold_at: string;
}

interface RawExpense {
  category: "bahan_harian" | "perlengkapan";
  amount: number;
  expense_date: string;
}

type DashboardRecapRow = RecapRow & {
  date: string;
  transactions: number;
  revenue: number;
  expense: number;
};

const HEADER_TITLES: Record<AdminSection, string> = {
  overview: "Ringkasan & Grafik",
  recap: "Tabel Rekap Keuangan",
  sales: "Rincian Penjualan",
  expenses: "Rincian Pengeluaran",
  products: "Varian Es WatMel",
};

// Mengambil tanggal hari ini dalam format YYYY-MM-DD (WIB)
function getTodayWibDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Mengelompokkan tanggal ke kunci periode (harian, awal pekan Senin, atau awal bulan) dalam WIB
function getJakartaPeriodKey(dateInput: string, period: RecapPeriod): string {
  if (!dateInput) return "";

  const dateObj =
    dateInput.length === 10 ? new Date(`${dateInput}T00:00:00+07:00`) : new Date(dateInput);
  if (Number.isNaN(dateObj.getTime())) return "";

  const jakartaStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);

  if (period === "daily") return jakartaStr;
  if (period === "monthly") return `${jakartaStr.slice(0, 7)}-01`;

  const [y, m, d] = jakartaStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  return utcDate.toISOString().slice(0, 10);
}

export default function AdminPage() {
  const router = useRouter();

  // State tanggal & identitas sesi admin
  const [todayWib, setTodayWib] = useState<string>("");
  const [adminName, setAdminName] = useState<string>("Admin");
  const [userId, setUserId] = useState<string | null>(null);

  // State navigasi sidebar & drawer mobile/tablet
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // State filter periode, mode grafik, & mode tabel rekap
  const [period, setPeriod] = useState<KpiPeriod>("all");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [rangeStart, setRangeStart] = useState<string>("");
  const [rangeEnd, setRangeEnd] = useState<string>("");
  const [trendMode, setTrendMode] = useState<TrendMode>("perbandingan");
  const [recapMode, setRecapMode] = useState<RecapTableMode>("daily");

  // State data utama dari Supabase
  const [transactions, setTransactions] = useState<RawTransaction[]>([]);
  const [expenses, setExpenses] = useState<RawExpense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [rawItems, setRawItems] = useState<RawTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const chartPeriod: RecapPeriod =
    period === "all" || period === "range" ? "daily" : period;

  // Memuat transaksi, pengeluaran, produk, dan item transaksi secara paralel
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

  // Inisialisasi tanggal WIB & sesi pengguna di sisi klien
  useEffect(() => {
    const currentWib = getTodayWibDateKey();
    setTodayWib(currentWib);
    setSelectedDate((prev) => prev || currentWib);
    setRangeStart((prev) => prev || currentWib);
    setRangeEnd((prev) => prev || currentWib);

    const cachedName = sessionStorage.getItem("userName");
    const cachedId = sessionStorage.getItem("userId");
    if (cachedName) setAdminName(cachedName);
    if (cachedId) setUserId(cachedId);
    loadAdminData();
  }, [loadAdminData]);

  // Helper agregasi transaksi & pengeluaran per kunci periode WIB
  const buildAggregatedRows = useCallback(
    (targetPeriod: RecapPeriod): DashboardRecapRow[] => {
      const map = new Map<string, DashboardRecapRow>();

      const ensureRow = (key: string): DashboardRecapRow => {
        let existing = map.get(key);
        if (!existing) {
          existing = {
            periode: key,
            date: key,
            jumlah_transaksi: 0,
            transactions: 0,
            pemasukan: 0,
            revenue: 0,
            pengeluaran_bahan_harian: 0,
            pengeluaran_perlengkapan: 0,
            total_pengeluaran: 0,
            expense: 0,
            selisih_bersih: 0,
          };
          map.set(key, existing);
        }
        return existing;
      };

      for (const tx of transactions) {
        const key = getJakartaPeriodKey(tx.sold_at, targetPeriod);
        if (!key) continue;
        const row = ensureRow(key);
        const amount = Number(tx.total_amount) || 0;
        row.jumlah_transaksi += 1;
        row.transactions += 1;
        row.pemasukan += amount;
        row.revenue += amount;
      }

      for (const exp of expenses) {
        const key = getJakartaPeriodKey(exp.expense_date, targetPeriod);
        if (!key) continue;
        const row = ensureRow(key);
        const amt = Number(exp.amount) || 0;
        if (exp.category === "bahan_harian") {
          row.pengeluaran_bahan_harian += amt;
        } else {
          row.pengeluaran_perlengkapan += amt;
        }
        row.total_pengeluaran += amt;
        row.expense += amt;
      }

      return Array.from(map.values())
        .map((row) => ({
          ...row,
          selisih_bersih: row.pemasukan - row.total_pengeluaran,
        }))
        .sort((a, b) => b.periode.localeCompare(a.periode));
    },
    [transactions, expenses]
  );

  // Rekap teragregasi sesuai periode grafik aktif
  const recapRows = useMemo(
    () => buildAggregatedRows(chartPeriod),
    [buildAggregatedRows, chartPeriod]
  );

  // Rekap harian khusus untuk perhitungan KPI yang akurat di semua mode filter
  const dailyRecapRows = useMemo(
    () => buildAggregatedRows("daily"),
    [buildAggregatedRows]
  );

  // Rekap khusus tabel rekap (mengikuti mode Harian, Mingguan, Bulanan, atau Range)
  const recapTableRows = useMemo(
    () => buildAggregatedRows(recapMode === "range" ? "daily" : recapMode),
    [buildAggregatedRows, recapMode]
  );

  // Rentang tanggal aktif WIB untuk menyaring transaksi, metode bayar, dan produk terlaris
  const activeWibRange = useMemo<{ startKey: string; endKey: string } | null>(() => {
    if (period === "all") return null;

    const anchorKey = selectedDate || todayWib;
    if (period === "range") {
      const rawStart = rangeStart || anchorKey;
      const rawEnd = rangeEnd || rawStart;
      if (!rawStart || !rawEnd) return null;
      return rawStart <= rawEnd
        ? { startKey: rawStart, endKey: rawEnd }
        : { startKey: rawEnd, endKey: rawStart };
    }

    if (!anchorKey) return null;
    if (period === "daily") {
      return { startKey: anchorKey, endKey: anchorKey };
    }
    if (period === "weekly") {
      const [y, m, d] = anchorKey.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d - 6, 12, 0, 0));
      const startKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(dt);
      return { startKey, endKey: anchorKey };
    }

    const [y, m] = anchorKey.split("-");
    return { startKey: `${y}-${m}-01`, endKey: anchorKey };
  }, [period, selectedDate, todayWib, rangeStart, rangeEnd]);

  const filteredTransactions = useMemo(() => {
    if (period === "all") return transactions;
    if (!activeWibRange) return [];

    const { startKey, endKey } = activeWibRange;
    return transactions.filter((tx) => {
      const txDate = getJakartaPeriodKey(tx.sold_at, "daily");
      return txDate !== "" && txDate >= startKey && txDate <= endKey;
    });
  }, [transactions, period, activeWibRange]);

  const filteredRecapRows = useMemo(() => {
    if (period === "all" || !activeWibRange) return recapRows;

    const { startKey, endKey } = activeWibRange;
    return recapRows.filter((row) => {
      const key = row.periode || row.date;
      return key >= startKey && key <= endKey;
    });
  }, [recapRows, period, activeWibRange]);

  const paymentStats: PaymentStatItem[] = useMemo(() => {
    const statsMap = new Map<string, { count: number; amount: number }>([
      ["tunai", { count: 0, amount: 0 }],
      ["qris", { count: 0, amount: 0 }],
      ["transfer", { count: 0, amount: 0 }],
    ]);

    for (const tx of filteredTransactions) {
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
  }, [filteredTransactions]);

  const txWibDateMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const tx of transactions) {
      if (typeof tx.id === "number" && tx.sold_at) {
        const wibDate = getJakartaPeriodKey(tx.sold_at, "daily");
        if (wibDate) map.set(tx.id, wibDate);
      }
    }
    return map;
  }, [transactions]);

  const filteredTxIds = useMemo(() => {
    const ids = new Set<number>();
    for (const tx of filteredTransactions) {
      if (typeof tx.id === "number") ids.add(tx.id);
    }
    return ids;
  }, [filteredTransactions]);

  const topProductEntries: TopProductsSaleEntry[] = useMemo(() => {
    const entries: TopProductsSaleEntry[] = [];
    for (const item of rawItems) {
      const txId = Number(item.transaction_id);
      if (!filteredTxIds.has(txId)) continue;
      const dateStr = txWibDateMap.get(txId);
      if (!dateStr) continue;

      entries.push({
        product_id: Number(item.product_id),
        transaction_id: txId,
        date: dateStr,
        quantity: Number(item.quantity) || 0,
        txCount: 1,
      });
    }
    return entries;
  }, [rawItems, filteredTxIds, txWibDateMap]);

  const dailySaleItems: DailySaleItem[] = useMemo(() => {
    const list: DailySaleItem[] = [];
    for (const item of rawItems) {
      const txId = Number(item.transaction_id);
      const wibDate = txWibDateMap.get(txId);
      if (!wibDate) continue;

      list.push({
        transactionId: txId,
        date: wibDate,
        quantity: Number(item.quantity) || 0,
        amount: Number(item.subtotal) || 0,
      });
    }
    return list;
  }, [rawItems, txWibDateMap]);

  const handleLogout = () => {
    sessionStorage.removeItem("userRole");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userId");
    router.push("/");
    router.refresh();
  };

  const headerTitle = HEADER_TITLES[activeSection];

  return (
    // Cegah overflow horizontal global pada HP & tablet
    <div className="min-h-screen flex bg-slate-50/90 text-slate-800 overflow-x-clip">
      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setMobileMenuOpen(false);
        }}
        adminName={adminName}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onGoToKasir={() => router.push("/kasir")}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header sticky dengan tombol drawer untuk layar < lg */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 print:hidden">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu sidebar"
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0 touch-manipulation"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  {headerTitle}
                </h1>
                <p className="text-[11px] text-slate-500 truncate">
                  Dashboard Admin Es WatMel
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shrink-0 touch-manipulation"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-6 py-3.5 sm:py-4 space-y-3.5 bg-white">
          {loading &&
          transactions.length === 0 &&
          expenses.length === 0 &&
          products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-rose-600" />
              <p className="text-xs sm:text-sm text-slate-500">
                Memuat data dashboard admin...
              </p>
            </div>
          ) : activeSection === "sales" ? (
            <DailySalesDetail todayWib={todayWib} />
          ) : activeSection === "overview" ? (
            <>
              {/* Toolbar periode & cetak */}
              <DashboardFilterBar
                period={period}
                onPeriodChange={setPeriod}
                selectedDate={selectedDate}
                onSelectedDateChange={setSelectedDate}
                rangeStart={rangeStart}
                onRangeStartChange={setRangeStart}
                rangeEnd={rangeEnd}
                onRangeEndChange={setRangeEnd}
                todayWib={todayWib}
              />

              <KpiCards
                rows={dailyRecapRows}
                saleItems={dailySaleItems}
                period={period}
                selectedDate={selectedDate}
                todayDate={todayWib}
                startDate={rangeStart}
                endDate={rangeEnd}
              />

              {/* Mode grafik tren */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 print:hidden">
                {(
                  [
                    { id: "perbandingan", label: "Perbandingan" },
                    { id: "pendapatan", label: "Pendapatan" },
                    { id: "pengeluaran", label: "Pengeluaran" },
                  ] as const
                ).map((modeItem) => {
                  const active = trendMode === modeItem.id;
                  return (
                    <button
                      key={modeItem.id}
                      type="button"
                      onClick={() => setTrendMode(modeItem.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 touch-manipulation ${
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

              {/* Grid 2 kolom bersebelahan: Pendapatan Harian & Donut Metode Pembayaran */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch min-w-0">
                <div className="min-w-0 lg:col-span-7">
                  <TrendLineChart
                    rows={filteredRecapRows}
                    period={chartPeriod}
                    mode={trendMode}
                  />
                </div>
                <div className="min-w-0 lg:col-span-5">
                  <PaymentMethodChart items={paymentStats} />
                </div>
              </div>

              {/* Grid 2 kolom berderet ke samping: Arus Kas & Top Products */}
              <section className="admin-bottom-grid gap-3.5 items-stretch min-w-0">
                <div className="min-w-0 overflow-hidden">
                  <CashflowChart rows={filteredRecapRows} period={chartPeriod} />
                </div>

                <div className="min-w-0 overflow-hidden">
                  <TopProductsChart
                    entries={topProductEntries}
                    catalogProducts={products}
                    maxProducts={6}
                    period={period}
                    selectedDate={selectedDate}
                    startDate={rangeStart}
                    endDate={rangeEnd}
                  />
                </div>
              </section>

              <style jsx>{`
                .admin-bottom-grid {
                  display: grid;
                  grid-template-columns: minmax(0, 1fr);
                }
                @media (min-width: 1024px) {
                  .admin-bottom-grid {
                    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.35fr);
                  }
                }
                @media print {
                  .admin-bottom-grid {
                    display: grid !important;
                    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.35fr) !important;
                    gap: 10px !important;
                  }
                }
              `}</style>
            </>
          ) : activeSection === "expenses" ? (
            <DailyExpenseDetail
              todayWib={todayWib}
              userId={userId}
              onChanged={loadAdminData}
            />
          ) : activeSection === "recap" ? (
            <RecapTable
              rows={recapTableRows}
              period={recapMode === "range" ? "daily" : recapMode}
              mode={recapMode}
              onModeChange={setRecapMode}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              onRangeStartChange={setRangeStart}
              onRangeEndChange={setRangeEnd}
            />
          ) : (
            <ProductManager products={products} onRefresh={loadAdminData} />
          )}
        </main>
      </div>
    </div>
  );
}