"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, RefreshCw, ShoppingCart, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";

export type ExpenseCategory = "bahan_harian" | "perlengkapan";

export interface ExpenseRecord {
  id: number | string;
  category: ExpenseCategory;
  item_name?: string | null;
  description?: string | null;
  note?: string | null;
  amount: number;
  expense_date: string;
  created_by?: string | null;
}

interface KasirExpensesTabProps {
  todayWib: string;
  userId: string | null;
  onChanged?: () => Promise<void> | void;
}

// Mengambil hanya digit angka dari input nominal
function parseDigits(value: string): string {
  return value.replace(/\D/g, "");
}

// Memformat digit angka menjadi format ribuan IDR (contoh: "200000" -> "200.000")
function formatIdrDigits(digits: string): string {
  if (!digits) return "";
  return Number(digits).toLocaleString("id-ID");
}

export default function KasirExpensesTab({
  todayWib,
  userId,
  onChanged,
}: KasirExpensesTabProps) {
  // Tanggal operasional WIB yang sedang dilihat/diinput
  const [selectedDate, setSelectedDate] = useState<string>(todayWib);
  const [rows, setRows] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // State form tambah pengeluaran baru (amount menyimpan digit murni tanpa titik)
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("bahan_harian");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (todayWib && !selectedDate) {
      setSelectedDate(todayWib);
    }
  }, [todayWib, selectedDate]);

  // Mengambil daftar pengeluaran dari Supabase sesuai tanggal WIB aktif
  const loadExpenses = useCallback(async () => {
    const targetDate = selectedDate || todayWib;
    if (!targetDate) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("expense_date", targetDate)
        .order("id", { ascending: true });

      if (error) throw new Error(error.message);
      setRows((data as ExpenseRecord[]) || []);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Gagal memuat pengeluaran harian.",
      });
    } finally {
      setLoading(false);
    }
  }, [selectedDate, todayWib]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const totalExpense = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [rows]
  );

  // Menyimpan pengeluaran baru ke Supabase agar langsung terbaca di dashboard admin
const handleAddExpense = async (e: React.FormEvent) => {
  e.preventDefault();
  setFeedback(null);

  const trimmedDesc = description.trim();
  const numericAmount = Number(amount);
  const targetDate = selectedDate || todayWib;

  if (!trimmedDesc) {
    setFeedback({ type: "error", message: "Keterangan pengeluaran wajib diisi." });
    return;
  }
  if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    setFeedback({ type: "error", message: "Nominal harus lebih dari Rp 0." });
    return;
  }

  setSubmitting(true);
  try {
    const basePayload: Record<string, unknown> = {
      item_name: trimmedDesc,
      description: trimmedDesc,
      category,
      amount: numericAmount,
      expense_date: targetDate,
    };
    if (userId) basePayload.created_by = userId;

    let { error } = await supabase.from("expenses").insert(basePayload);

    // Fallback jika tabel tidak memakai kolom `description`
    if (error && error.message.toLowerCase().includes("description")) {
      const retryPayload: Record<string, unknown> = {
        item_name: trimmedDesc,
        note: trimmedDesc,
        category,
        amount: numericAmount,
        expense_date: targetDate,
      };
      if (userId) retryPayload.created_by = userId;

      const retry = await supabase.from("expenses").insert(retryPayload);
      error = retry.error;
    }

    if (error) throw new Error(error.message);

    setDescription("");
    setAmount("");
    setFeedback({ type: "success", message: "Pengeluaran harian tersimpan ke database." });
    await loadExpenses();
    await onChanged?.();
  } catch (err) {
    setFeedback({
      type: "error",
      message: err instanceof Error ? err.message : "Gagal menyimpan pengeluaran.",
    });
  } finally {
    setSubmitting(false);
  }
};

  // Menghapus baris pengeluaran yang salah input
  const handleDeleteExpense = async (id: number | string) => {
    setFeedback(null);
    setDeletingId(id);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw new Error(error.message);
      setFeedback({ type: "success", message: "Baris pengeluaran dihapus." });
      await loadExpenses();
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

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Kartu utama bergaya tabel Pengeluaran Harian */}
      <div className="overflow-hidden rounded-2xl border-2 border-emerald-700/80 bg-white shadow-sm">
        {/* Header hijau */}
        <div
          style={{ backgroundColor: "#047857", color: "#ffffff" }}
          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold italic tracking-tight text-white">
                Pengeluaran Harian
              </h2>
              <p className="text-[11px] text-emerald-100">
                Tersinkron ke rekap &amp; arus kas Dashboard Admin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Tanggal pengeluaran WIB"
              max={todayWib || undefined}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayWib)}
              className="rounded-lg bg-white text-slate-800 px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={loadExpenses}
              disabled={loading}
              aria-label="Muat ulang pengeluaran"
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Form input pengeluaran harian dengan format IDR otomatis */}
        <form
          onSubmit={handleAddExpense}
          className="p-4 bg-emerald-50/50 border-b border-emerald-200/80 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch"
        >
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Keterangan (misal: Semangka, Es batu, Cup)"
            className="md:col-span-5 min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-emerald-600"
          />

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            aria-label="Kategori pengeluaran"
            className="md:col-span-3 min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
          >
            <option value="bahan_harian">Bahan Harian</option>
            <option value="perlengkapan">Perlengkapan</option>
          </select>

          <div className="md:col-span-2 flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-emerald-600">
  <span className="select-none shrink-0 text-xs sm:text-sm font-semibold text-slate-400">
    Rp
  </span>
  <input
    type="text"
    inputMode="numeric"
    autoComplete="off"
    aria-label="Nominal pengeluaran IDR"
    value={formatIdrDigits(amount)}
    onChange={(e) => setAmount(parseDigits(e.target.value))}
    placeholder="0"
    className="w-full min-w-0 bg-transparent text-sm text-slate-800 tabular-nums focus:outline-none"
  />
</div>

          <button
            type="submit"
            disabled={submitting}
            style={{ backgroundColor: "#047857", color: "#ffffff" }}
            className="md:col-span-2 min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{submitting ? "Menyimpan..." : "Simpan"}</span>
          </button>
        </form>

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

        {/* Tabel No. | Keterangan | Nominal */}
        <div className="p-4">
          <div className="overflow-x-auto rounded-xl border border-emerald-200">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-lime-200/80 text-slate-900 font-bold border-b border-emerald-200">
                  <th className="py-2.5 px-3 w-14 text-center">No.</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Kategori</th>
                  <th className="py-2.5 px-3 text-right">Nominal</th>
                  <th className="py-2.5 px-2 w-12 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline-block mr-2" />
                      Memuat pengeluaran...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Belum ada pengeluaran tercatat pada tanggal ini.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-600 tabular-nums">
                        {idx + 1}.
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">
  {row.item_name || row.description || row.note || "-"}
</td>
                      <td className="py-2.5 px-3 hidden sm:table-cell text-xs text-slate-500">
                        {row.category === "bahan_harian"
                          ? "Bahan Harian"
                          : "Perlengkapan"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatRupiah(Number(row.amount) || 0)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          disabled={deletingId === row.id}
                          onClick={() => handleDeleteExpense(row.id)}
                          aria-label={`Hapus pengeluaran ${idx + 1}`}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-lime-200/80 border-t border-emerald-300 font-extrabold text-slate-900">
                  <td colSpan={3} className="py-3 px-3 text-sm sm:text-base">
                    Total Pengeluaran
                  </td>
                  <td className="py-3 px-3 text-right text-sm sm:text-base tabular-nums">
                    {formatRupiah(totalExpense)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}