"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Menu, Printer, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Product, RecapPeriod, RecapRow } from "@/lib/types";
import AdminSidebar, { AdminSection } from "@/components/layout/AdminSidebar";
import KpiCards, { DailySaleItem, KpiPeriod } from "@/components/dashboard/KpiCards";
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

// Tipe baris rekap yang diperluas agar KpiCards bisa membaca alias tanggal & metrik secara konsisten
type DashboardRecapRow = RecapRow & {
  date: string;
  transactions: number;
  revenue: number;
  expense: number;
};

// Mengambil tanggal hari ini dalam format YYYY-MM-DD (zona waktu WIB)
function getTodayWibDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Mengelompokkan tanggal ke kunci periode harian (YYYY-MM-DD), mingguan (Senin WIB), atau bulanan (YYYY-MM-01)
function getJakartaPeriodKey(dateInput: string, period: RecapPeriod): string {
  if (!dateInput) return "";

  // Jika input sudah YYYY-MM-DD, pakai anchor WIB agar tidak bergeser hari saat konversi zona waktu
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

  // Periode mingguan: hitung tanggal hari Senin pada pekan yang sama di zona waktu WIB
  const [y, m, d] = jakartaStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  return utcDate.toISOString().slice(0, 10);
}

export default function AdminPage() {
  const router = useRouter();

  // Tanggal hari ini (WIB) untuk default filter tanggal dan batas maksimal input
  const [todayWib, setTodayWib] = useState<string>("");

  // State identitas admin, navigasi sidebar, filter grafik/tanggal, dan data dashboard
  const [adminName, setAdminName] = useState<string>("Admin");
  const [userId, setUserId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [period, setPeriod] = useState<KpiPeriod>("daily");
  const [selectedDate, setSelectedDate] = useState<string>(todayWib);
  const [trendMode, setTrendMode] = useState<TrendMode>("pendapatan");
  const [transactions, setTransactions] = useState<RawTransaction[]>([]);
  const [expenses, setExpenses] = useState<RawExpense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [rawItems, setRawItems] = useState<RawTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Normalisasi periode untuk komponen grafik/tabel yang masih bertipe RecapPeriod
  const chartPeriod: RecapPeriod = period === "all" ? "monthly" : period;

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

  // Memuat identitas sesi dari sessionStorage dan mengambil data awal saat halaman dibuka
  useEffect(() => {
    const currentWib = getTodayWibDateKey();
    setTodayWib(currentWib);
    setSelectedDate((prev) => prev || currentWib);

    const cachedName = sessionStorage.getItem("userName");
    const cachedId = sessionStorage.getItem("userId");
    if (cachedName) setAdminName(cachedName);
    if (cachedId) setUserId(cachedId);
    loadAdminData();
  }, [loadAdminData]);

  // Mengagregasi pemasukan, transaksi, dan pengeluaran per periode WIB untuk KPI, grafik, dan tabel rekap
  const recapRows: DashboardRecapRow[] = useMemo(() => {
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

    // Hitung transaksi & pendapatan berdasarkan tanggal WIB dari `sold_at`
    for (const tx of transactions) {
      const key = getJakartaPeriodKey(tx.sold_at, chartPeriod);
      if (!key) continue;
      const row = ensureRow(key);
      const amount = Number(tx.total_amount) || 0;
      row.jumlah_transaksi += 1;
      row.transactions += 1;
      row.pemasukan += amount;
      row.revenue += amount;
    }

    // Hitung pengeluaran berdasarkan `expense_date` WIB dan pisahkan per kategori
    for (const exp of expenses) {
      const key = getJakartaPeriodKey(exp.expense_date, chartPeriod);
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
  }, [transactions, expenses, chartPeriod]);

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

  // Memetakan tanggal transaksi dalam format WIB (YYYY-MM-DD) agar konsisten di semua grafik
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

  // Mengambil data penjualan kasir murni dari tabel `transaction_items` untuk grafik produk terlaris
  const topProductEntries: TopProductsSaleEntry[] = useMemo(() => {
    const entries: TopProductsSaleEntry[] = [];
    for (const item of rawItems) {
      const dateStr = txWibDateMap.get(Number(item.transaction_id));
      if (!dateStr) continue;

      entries.push({
        product_id: Number(item.product_id),
        date: dateStr,
        quantity: Number(item.quantity) || 0,
        txCount: 1,
      });
    }
    return entries;
  }, [rawItems, txWibDateMap]);

  // Memetakan tiap item penjualan ke tanggal WIB transaksi agar KpiCards menghitung cup sinkron dengan KPI lain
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
              {/* Kontrol toggle periode, filter per tanggal, dan cetak laporan */}
              <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Toggle Harian | Mingguan | Bulanan | Semua */}
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 shadow-2xs">
                    {(
                      [
                        { id: "daily", label: "Harian" },
                        { id: "weekly", label: "Mingguan" },
                        { id: "monthly", label: "Bulanan" },
                        { id: "all", label: "Semua" },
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

                  {/* Pemilih tanggal spesifik (WIB) disembunyikan saat mode akumulasi semua waktu */}
                  {period !== "all" && (
                    <input
                      type="date"
                      aria-label="Filter berdasarkan tanggal"
                      max={todayWib || undefined}
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value || todayWib)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 cursor-pointer"
                    />
                  )}

                  {period !== "all" && todayWib && selectedDate && selectedDate !== todayWib && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(todayWib)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                    >
                      Hari ini
                    </button>
                  )}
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

              {/* Ringkasan kartu KPI (sinkron dengan periode, tanggal pilihan, dan mode Semua) */}
              <KpiCards
                rows={recapRows}
                saleItems={dailySaleItems}
                period={period}
                selectedDate={selectedDate}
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
              <TrendLineChart rows={recapRows} period={chartPeriod} mode={trendMode} />

              {/* Grid grafik bawah: metode pembayaran, arus kas, dan top products */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <PaymentMethodChart items={paymentStats} />
                <CashflowChart rows={recapRows} period={chartPeriod} />
              </div>

              <TopProductsChart
                entries={topProductEntries}
                catalogProducts={products}
                maxProducts={6}
              />
            </>
          ) : activeSection === "recap" ? (
            <RecapTable rows={recapRows} period={chartPeriod} />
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