"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, RefreshCw, Save, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";

// Tipe filter periode operasional berbasis zona waktu WIB (termasuk rentang tanggal kustom)
type ExpensePeriodFilter = "all" | "daily" | "weekly" | "monthly" | "range";

// Struktur baris rincian pengeluaran yang diambil dari tabel Supabase `expenses`
interface ExpenseDetailRow {
  id: number | string;
  category: "bahan_harian" | "perlengkapan" | string;
  item_name?: string | null;
  description?: string | null;
  note?: string | null;
  amount: number;
  expense_date: string;
}

interface DailyExpenseDetailProps {
  todayWib: string;
  userId?: string | null;
  onChanged?: () => Promise<void> | void;
}

/**
 * Mengonversi tanggal input menjadi key YYYY-MM-DD sesuai zona waktu Asia/Jakarta (WIB).
 */
function getWibDateKey(dateInput: string): string {
  if (!dateInput) return "";
  const dateObj =
    dateInput.length === 10
      ? new Date(`${dateInput}T00:00:00+07:00`)
      : new Date(dateInput);
  if (Number.isNaN(dateObj.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);
}

/**
 * Menghitung rentang Senin–Minggu (WIB) berdasarkan tanggal acuan.
 */
function getWibWeekRange(anchorDate: string): { start: string; end: string } {
  const base = anchorDate || getWibDateKey(new Date().toISOString());
  const [y, m, d] = base.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(utcDate);
  monday.setUTCDate(utcDate.getUTCDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return {
    start: monday.toISOString().slice(0, 10),
    end: sunday.toISOString().slice(0, 10),
  };
}

/**
 * Memformat tanggal YYYY-MM-DD menjadi DD/MM/YYYY untuk tampilan Indonesia.
 */
function formatDateId(dateStr: string): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export default function DailyExpenseDetail({
  todayWib,
  userId = null,
  onChanged,
}: DailyExpenseDetailProps) {
  // State filter periode, tanggal acuan, range tanggal kustom, dan kategori
  const [periodFilter, setPeriodFilter] = useState<ExpensePeriodFilter>("all");
  const [selectedDate, setSelectedDate] = useState<string>(todayWib);
  const [startDate, setStartDate] = useState<string>(todayWib);
  const [endDate, setEndDate] = useState<string>(todayWib);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // State data tabel & status aksi
  const [rows, setRows] = useState<ExpenseDetailRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // State modal pop-up tambah pengeluaran
  const [modalOpen, setModalOpen] = useState(false);
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<"bahan_harian" | "perlengkapan">(
    "bahan_harian"
  );
  const [amountInput, setAmountInput] = useState("");
  const [expenseDate, setExpenseDate] = useState<string>(todayWib);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Sinkronkan tanggal acuan & default range awal saat `todayWib` tersedia
  useEffect(() => {
    if (!todayWib) return;
    if (!selectedDate) setSelectedDate(todayWib);
    if (!startDate) setStartDate(todayWib);
    if (!endDate) setEndDate(todayWib);
  }, [todayWib, selectedDate, startDate, endDate]);

  // Mengambil seluruh catatan pengeluaran dari Supabase
  const loadRows = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .order("expense_date", { ascending: false })
        .order("id", { ascending: false });

      if (error) throw new Error(error.message);
      setRows((data as ExpenseDetailRow[]) || []);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal memuat rincian pengeluaran harian.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  // Normalisasi batas range agar tetap valid walau user memilih tanggal terbalik
  const normalizedRange = useMemo(() => {
    const rawStart = startDate || "";
    const rawEnd = endDate || "";
    if (rawStart && rawEnd && rawStart > rawEnd) {
      return { start: rawEnd, end: rawStart };
    }
    return { start: rawStart, end: rawEnd };
  }, [startDate, endDate]);

  // Filter data berdasarkan periode (semua, harian, mingguan, bulanan, range) dalam WIB
  const periodFilteredRows = useMemo(() => {
    const anchor = selectedDate || todayWib;
    const weekRange = getWibWeekRange(anchor);
    const monthPrefix = anchor ? anchor.slice(0, 7) : "";

    return rows.filter((row) => {
      const wibDate = getWibDateKey(row.expense_date);
      if (periodFilter === "daily") {
        return anchor ? wibDate === anchor : true;
      }
      if (periodFilter === "weekly") {
        return wibDate >= weekRange.start && wibDate <= weekRange.end;
      }
      if (periodFilter === "monthly") {
        return monthPrefix ? wibDate.startsWith(monthPrefix) : true;
      }
      if (periodFilter === "range") {
        const { start, end } = normalizedRange;
        if (start && wibDate < start) return false;
        if (end && wibDate > end) return false;
        return true;
      }
      return true;
    });
  }, [rows, periodFilter, selectedDate, todayWib, normalizedRange]);

  // Pisahkan data menjadi dua kategori utama
  const bahanRows = useMemo(
    () => periodFilteredRows.filter((r) => r.category === "bahan_harian"),
    [periodFilteredRows]
  );

  const perlengkapanRows = useMemo(
    () => periodFilteredRows.filter((r) => r.category !== "bahan_harian"),
    [periodFilteredRows]
  );

  // Hitung subtotal per kategori & total keseluruhan sesuai filter kategori aktif
  const totalBahan = useMemo(
    () => bahanRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [bahanRows]
  );

  const totalPerlengkapan = useMemo(
    () => perlengkapanRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [perlengkapanRows]
  );

  const totalKeseluruhan = useMemo(() => {
    if (categoryFilter === "bahan_harian") return totalBahan;
    if (categoryFilter === "perlengkapan") return totalPerlengkapan;
    return totalBahan + totalPerlengkapan;
  }, [categoryFilter, totalBahan, totalPerlengkapan]);

  // Deskripsi periode aktif pada header
  const periodCaption = useMemo(() => {
    const anchor = selectedDate || todayWib;
    if (periodFilter === "all") {
      return "Menampilkan seluruh catatan pengeluaran (WIB)";
    }
    if (periodFilter === "daily") {
      return `Filter Harian: ${formatDateId(anchor)} (WIB)`;
    }
    if (periodFilter === "weekly") {
      const range = getWibWeekRange(anchor);
      return `Filter Mingguan: ${formatDateId(range.start)} – ${formatDateId(range.end)} (WIB)`;
    }
    if (periodFilter === "monthly") {
      const [y, m] = (anchor || "").split("-");
      return y && m ? `Filter Bulanan: ${m}/${y} (WIB)` : "Filter Bulanan (WIB)";
    }
    const { start, end } = normalizedRange;
    if (start && end) {
      return `Filter Rentang: ${formatDateId(start)} – ${formatDateId(end)} (WIB)`;
    }
    if (start) return `Filter Rentang: mulai ${formatDateId(start)} (WIB)`;
    if (end) return `Filter Rentang: sampai ${formatDateId(end)} (WIB)`;
    return "Filter Rentang: semua tanggal (WIB)";
  }, [periodFilter, selectedDate, todayWib, normalizedRange]);

  // Aktifkan mode range dan pastikan ada nilai awal yang masuk akal
  const handleSelectRangeFilter = () => {
    setPeriodFilter("range");
    if (!startDate && !endDate) {
      const fallback = selectedDate || todayWib;
      setStartDate(fallback);
      setEndDate(fallback);
    }
  };

  // Reset batas tanggal rentang ke hari ini (WIB)
  const handleResetRange = () => {
    setStartDate(todayWib);
    setEndDate(todayWib);
  };

  // Buka modal tambah pengeluaran dengan kategori awal yang relevan
  const openModal = (presetCategory?: "bahan_harian" | "perlengkapan") => {
    setModalError(null);
    setItemName("");
    setCategory(
      presetCategory ||
        (categoryFilter === "perlengkapan" ? "perlengkapan" : "bahan_harian")
    );
    setAmountInput("");
    setExpenseDate(
      periodFilter === "range"
        ? normalizedRange.end || normalizedRange.start || todayWib
        : selectedDate || todayWib
    );
    setNote("");
    setModalOpen(true);
  };

  // Simpan pengeluaran baru ke Supabase lalu segarkan data parent
  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const trimmedName = itemName.trim();
    const numericAmount = Number(amountInput.replace(/\D/g, "")) || 0;
    const targetDate = expenseDate || selectedDate || todayWib;

    if (!trimmedName) {
      setModalError("Keterangan pengeluaran wajib diisi.");
      return;
    }
    if (numericAmount <= 0) {
      setModalError("Nominal harus lebih dari Rp 0.");
      return;
    }
    if (!targetDate) {
      setModalError("Tanggal operasional WIB wajib dipilih.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        item_name: trimmedName,
        category,
        amount: numericAmount,
        unit_cost: numericAmount,
        expense_date: targetDate,
        note: note.trim() || null,
      };
      if (userId) payload.created_by = userId;

      const { error } = await supabase.from("expenses").insert(payload);
      if (error) throw new Error(error.message);

      setModalOpen(false);
      setFeedback({
        type: "success",
        message: `Pengeluaran "${trimmedName}" (${formatRupiah(numericAmount)}) tersimpan.`,
      });

      await loadRows();
      await onChanged?.();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Gagal menyimpan pengeluaran."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Hapus satu baris pengeluaran berdasarkan ID
  const handleDelete = async (id: number | string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw new Error(error.message);
      setFeedback({ type: "success", message: "Baris pengeluaran dihapus." });
      await loadRows();
      await onChanged?.();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Gagal menghapus pengeluaran.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  /**
   * Merender satu kartu grid kategori (tanpa tombol + Tambah di header)
   * lengkap dengan kolom Catatan dan footer total yang menempel di bawah (`mt-auto`).
   */
  const renderCategoryGrid = (
    title: string,
    badgeClass: string,
    items: ExpenseDetailRow[],
    subtotal: number
  ) => (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col h-full">
      {/* Header kategori */}
      <div className="px-3.5 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/60">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${badgeClass}`}
          >
            {title}
          </span>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {items.length} item
          </span>
        </div>
      </div>

      {/* Tabel item kategori */}
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50/80 text-slate-600 font-bold border-b border-slate-200 text-xs">
              <th className="py-2 px-2.5 w-11 text-center">No.</th>
              <th className="py-2 px-2.5 w-24">Tanggal</th>
              <th className="py-2 px-2.5">Keterangan</th>
              <th className="py-2 px-2.5">Catatan</th>
              <th className="py-2 px-2.5 text-right">Nominal</th>
              <th className="py-2 px-2 w-12 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-7 text-center text-slate-400 text-xs"
                >
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-1.5" />
                  Memuat data...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-7 text-center text-slate-400 text-xs"
                >
                  Belum ada catatan {title.toLowerCase()}.
                </td>
              </tr>
            ) : (
              items.map((row, idx) => {
                // Tampilkan `description` sebagai fallback jika `note` kosong
                const noteText =
                  row.note?.trim() || row.description?.trim() || "-";

                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-2.5 text-center font-semibold text-slate-500 tabular-nums text-xs">
                      {idx + 1}.
                    </td>
                    <td className="py-2 px-2.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateId(getWibDateKey(row.expense_date))}
                    </td>
                    <td className="py-2 px-2.5 font-medium text-slate-800">
                      {row.item_name || row.description || "-"}
                    </td>
                    <td
                      className="py-2 px-2.5 text-xs text-slate-500 max-w-44 truncate"
                      title={noteText !== "-" ? noteText : undefined}
                    >
                      {noteText}
                    </td>
                    <td className="py-2 px-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(Number(row.amount) || 0)}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => handleDelete(row.id)}
                        aria-label={`Hapus ${title} ${idx + 1}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer subtotal sejajar di bagian bawah kartu */}
      <div className="mt-auto bg-slate-50 border-t border-slate-200 px-3 py-2.5 flex items-center justify-between font-extrabold text-slate-900 text-xs sm:text-sm">
        <span>Total {title}</span>
        <span className="tabular-nums whitespace-nowrap pr-9">
          {formatRupiah(subtotal)}
        </span>
      </div>
    </div>
  );

  const showBahan = categoryFilter === "all" || categoryFilter === "bahan_harian";
  const showPerlengkapan =
    categoryFilter === "all" || categoryFilter === "perlengkapan";

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {/* Toolbar filter & aksi utama */}
        <div className="px-4 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Rincian Catatan Pengeluaran Harian
            </h2>
            <p className="text-xs text-slate-500">{periodCaption}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter periode WIB + Rentang */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "daily", label: "Harian" },
                  { id: "weekly", label: "Mingguan" },
                  { id: "monthly", label: "Bulanan" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriodFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    periodFilter === tab.id
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSelectRangeFilter}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  periodFilter === "range"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Rentang
              </button>
            </div>

            {/* Filter kategori */}
            <select
              aria-label="Filter kategori pengeluaran"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="all">Semua Kategori</option>
              <option value="bahan_harian">Bahan Harian</option>
              <option value="perlengkapan">Perlengkapan</option>
            </select>

            {/* Input tanggal acuan untuk harian / mingguan / bulanan */}
            {periodFilter !== "all" && periodFilter !== "range" && (
              <input
                type="date"
                aria-label="Tanggal acuan filter WIB"
                max={todayWib || undefined}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || todayWib)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
              />
            )}

            {/* Input rentang tanggal (Dari - Sampai) */}
            {periodFilter === "range" && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
                <label className="text-[11px] font-semibold text-slate-500">
                  Dari
                </label>
                <input
                  type="date"
                  aria-label="Tanggal mulai rentang WIB"
                  max={endDate || todayWib || undefined}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                />
                <label className="text-[11px] font-semibold text-slate-500">
                  Sampai
                </label>
                <input
                  type="date"
                  aria-label="Tanggal akhir rentang WIB"
                  min={startDate || undefined}
                  max={todayWib || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleResetRange}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={loadRows}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Pengeluaran</span>
            </button>
          </div>
        </div>

        {/* Notifikasi feedback sukses / error */}
        {feedback && (
          <div
            className={`mx-4 mt-3 rounded-xl px-3.5 py-2 text-xs font-medium border ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Grid 2 kolom sejajar untuk Bahan Harian & Perlengkapan */}
        <div className="p-4 space-y-4">
          <div
            className={`grid grid-cols-1 gap-4 items-stretch ${
              showBahan && showPerlengkapan ? "lg:grid-cols-2" : ""
            }`}
          >
            {showBahan &&
              renderCategoryGrid(
                "Bahan Harian",
                "bg-emerald-50 text-emerald-700 border border-emerald-200",
                bahanRows,
                totalBahan
              )}

            {showPerlengkapan &&
              renderCategoryGrid(
                "Perlengkapan",
                "bg-amber-50 text-amber-700 border border-amber-200",
                perlengkapanRows,
                totalPerlengkapan
              )}
          </div>

          {/* Ringkasan total keseluruhan */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-extrabold text-slate-900">
            <span>Total Rincian Pengeluaran</span>
            <span className="tabular-nums">{formatRupiah(totalKeseluruhan)}</span>
          </div>
        </div>
      </div>

      {/* Pop-up modal form tambah pengeluaran harian */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-2xs"
            onClick={() => !submitting && setModalOpen(false)}
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3
                  id="expense-modal-title"
                  className="text-sm font-extrabold text-slate-900"
                >
                  Tambah Pengeluaran Harian
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tersimpan langsung ke rekap & arus kas (WIB)
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup pop up"
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="p-4 space-y-3 text-xs">
              {modalError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
                  {modalError}
                </div>
              )}

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Misal: Semangka, Es batu, Cup"
                  autoFocus
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value === "perlengkapan"
                          ? "perlengkapan"
                          : "bahan_harian"
                      )
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-slate-800 focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    <option value="bahan_harian">Bahan Harian</option>
                    <option value="perlengkapan">Perlengkapan</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700">
                    Tanggal (WIB)
                  </label>
                  <input
                    type="date"
                    max={todayWib || undefined}
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value || todayWib)}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-slate-800 focus:outline-none focus:border-rose-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Nominal
                </label>
                <div className="flex items-center gap-2 h-10 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-rose-500">
                  <span className="select-none shrink-0 font-semibold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      setAmountInput(
                        digits ? Number(digits).toLocaleString("id-ID") : ""
                      );
                    }}
                    placeholder="0"
                    className="w-full min-w-0 bg-transparent text-slate-800 font-semibold tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan tambahan..."
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-4 py-2 font-bold text-white cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}