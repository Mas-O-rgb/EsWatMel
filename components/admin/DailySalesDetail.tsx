"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, ReceiptText } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";

interface DailySalesDetailProps {
  /** Tanggal hari ini (YYYY-MM-DD WIB) dari parent. */
  todayWib: string;
}

type SalesPeriodFilter = "all" | "daily" | "weekly" | "monthly" | "range";

interface RawSaleRow {
  id: number;
  total_amount: number;
  payment_method: string | null;
  sold_at: string;
}

interface RawSaleItemRow {
  transaction_id: number;
  product_id: number;
  quantity: number;
  subtotal: number;
}

interface ProductNameRow {
  id: number;
  name: string;
}

// Mengubah timestamp transaksi menjadi kunci tanggal WIB (YYYY-MM-DD)
function toWibDateKey(isoStr: string): string {
  if (!isoStr) return "";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

// Memformat jam WIB singkat (HH:mm) untuk kolom waktu transaksi
function toWibTimeLabel(isoStr: string): string {
  if (!isoStr) return "-";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

// Memformat YYYY-MM-DD menjadi DD/MM/YYYY
function formatShortDate(key: string): string {
  const [y, m, d] = key.split("-");
  if (!y || !m || !d) return key;
  return `${d}/${m}/${y}`;
}

// Menggeser tanggal YYYY-MM-DD sejumlah hari tertentu
function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export default function DailySalesDetail({ todayWib }: DailySalesDetailProps) {
  const [period, setPeriod] = useState<SalesPeriodFilter>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [rangeStart, setRangeStart] = useState<string>("");
  const [rangeEnd, setRangeEnd] = useState<string>("");

  const [sales, setSales] = useState<RawSaleRow[]>([]);
  const [items, setItems] = useState<RawSaleItemRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

	const [productMap, setProductMap] = useState<Record<number, string>>({});

  // Memuat daftar transaksi, item per transaksi, dan nama varian produk
  const loadSalesData = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, itemRes, prodRes] = await Promise.all([
        supabase
          .from("transactions")
          .select("id, total_amount, payment_method, sold_at")
          .order("sold_at", { ascending: false }),
        supabase
          .from("transaction_items")
          .select("transaction_id, product_id, quantity, subtotal"),
        supabase.from("products").select("id, name"),
      ]);

      if (!txRes.error && txRes.data) {
        setSales(txRes.data as RawSaleRow[]);
      }
      if (!itemRes.error && itemRes.data) {
        setItems(itemRes.data as RawSaleItemRow[]);
      }
      if (!prodRes.error && prodRes.data) {
  const record: Record<number, string> = {};
  for (const p of prodRes.data as ProductNameRow[]) {
    record[Number(p.id)] = p.name;
  }
  setProductMap(record);
}
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (todayWib) {
      setSelectedDate((prev) => prev || todayWib);
      setRangeStart((prev) => prev || todayWib);
      setRangeEnd((prev) => prev || todayWib);
    }
    loadSalesData();
  }, [todayWib, loadSalesData]);

  // Gabungkan ringkasan varian per transaksi agar tabel mudah dibaca
  const itemsByTx = useMemo(() => {
    const map = new Map<number, { cups: number; summary: string }>();
    const grouped = new Map<number, Map<number, number>>();

    for (const it of items) {
      const txId = Number(it.transaction_id);
      const pid = Number(it.product_id);
      const qty = Number(it.quantity) || 0;

      let pMap = grouped.get(txId);
      if (!pMap) {
        pMap = new Map<number, number>();
        grouped.set(txId, pMap);
      }
      pMap.set(pid, (pMap.get(pid) || 0) + qty);
    }

    for (const [txId, pMap] of grouped.entries()) {
      let totalCups = 0;
      const parts: string[] = [];
      for (const [pid, qty] of pMap.entries()) {
        totalCups += qty;
        const name = productMap[pid] || `Produk #${pid}`;
        parts.push(`${name} (${qty})`);
      }
      map.set(txId, { cups: totalCups, summary: parts.join(", ") });
    }

    return map;
  }, [items, productMap]);

  // Saring transaksi berdasarkan periode WIB dan metode pembayaran
  const filteredSales = useMemo(() => {
    const anchor = selectedDate || todayWib;
    const rawStart = rangeStart || anchor;
    const rawEnd = rangeEnd || rawStart;
    const [minRange, maxRange] =
      rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];

    return sales.filter((tx) => {
      const method = (tx.payment_method || "tunai").toLowerCase();
      if (paymentFilter !== "all" && method !== paymentFilter) return false;

      if (period === "all") return true;
      const key = toWibDateKey(tx.sold_at);
      if (!key || !anchor) return false;

      if (period === "daily") return key === anchor;
      if (period === "weekly") {
        const startWeek = shiftDateKey(anchor, -6);
        return key >= startWeek && key <= anchor;
      }
      if (period === "monthly") {
        return key.slice(0, 7) === anchor.slice(0, 7);
      }
      return key >= minRange && key <= maxRange;
    });
  }, [sales, period, paymentFilter, selectedDate, todayWib, rangeStart, rangeEnd]);

  // Hitung total transaksi, cup, dan pendapatan pada filter aktif
  const totals = useMemo(() => {
    let cups = 0;
    let revenue = 0;
    for (const tx of filteredSales) {
      revenue += Number(tx.total_amount) || 0;
      cups += itemsByTx.get(Number(tx.id))?.cups || 0;
    }
    return {
      count: filteredSales.length,
      cups,
      revenue,
    };
  }, [filteredSales, itemsByTx]);

  return (
    <section className="space-y-3.5 min-w-0">
      {/* Toolbar filter selaras dengan Rincian Pengeluaran */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Rincian Catatan Penjualan Harian
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan riwayat transaksi kasir (WIB)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-0.5 shrink-0">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "daily", label: "Harian" },
                  { id: "weekly", label: "Mingguan" },
                  { id: "monthly", label: "Bulanan" },
                  { id: "range", label: "Rentang" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer shrink-0 ${
                    period === tab.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {period === "range" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Tanggal mulai penjualan"
                  value={rangeStart}
                  max={todayWib || undefined}
                  onChange={(e) => setRangeStart(e.target.value || todayWib)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="date"
                  aria-label="Tanggal akhir penjualan"
                  value={rangeEnd}
                  max={todayWib || undefined}
                  onChange={(e) => setRangeEnd(e.target.value || todayWib)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700"
                />
              </div>
            ) : period !== "all" ? (
              <input
                type="date"
                aria-label="Tanggal acuan penjualan"
                value={selectedDate}
                max={todayWib || undefined}
                onChange={(e) => setSelectedDate(e.target.value || todayWib)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              />
            ) : null}

            <select
              aria-label="Filter metode pembayaran"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="all">Semua Metode</option>
              <option value="tunai">Tunai</option>
              <option value="qris">QRIS</option>
              <option value="transfer">Transfer</option>
            </select>

            <button
              type="button"
              onClick={loadSalesData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Tabel riwayat transaksi dengan scroll horizontal aman di HP */}
        <div className="rounded-xl border border-slate-200/90 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600">
                <th className="py-2.5 px-3 w-12">No.</th>
                <th className="py-2.5 px-3 w-28">Tanggal</th>
                <th className="py-2.5 px-3 w-16">Jam</th>
                <th className="py-2.5 px-3">Varian Dibeli</th>
                <th className="py-2.5 px-3 w-20 text-center">Cup</th>
                <th className="py-2.5 px-3 w-24">Metode</th>
                <th className="py-2.5 px-3 w-32 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    {loading
                      ? "Memuat catatan penjualan..."
                      : "Belum ada catatan penjualan pada filter ini."}
                  </td>
                </tr>
              ) : (
                filteredSales.map((tx, idx) => {
                  const dateKey = toWibDateKey(tx.sold_at);
                  const detail = itemsByTx.get(Number(tx.id));
                  const methodLabel = (tx.payment_method || "tunai").toUpperCase();

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 text-slate-500 tabular-nums">{idx + 1}.</td>
                      <td className="py-2.5 px-3 text-slate-700 tabular-nums">
                        {formatShortDate(dateKey)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 tabular-nums">
                        {toWibTimeLabel(tx.sold_at)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">
                        {detail?.summary || `Transaksi #${tx.id}`}
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-700 tabular-nums">
                        {detail?.cups ?? 0}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {methodLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatRupiah(Number(tx.total_amount) || 0)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan total di bagian bawah */}
      <div className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
          <ReceiptText className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Total Rincian Penjualan ({totals.count} transaksi • {totals.cups} cup)
          </span>
        </div>
        <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
          {formatRupiah(totals.revenue)}
        </span>
      </div>
    </section>
  );
}