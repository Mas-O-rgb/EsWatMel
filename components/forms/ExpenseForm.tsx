"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Loader2, WalletCards } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";
import { ExpenseCategory } from "@/lib/types";

interface ExpenseFormProps {
  // ID profil kasir/admin yang mencatat pengeluaran
  userId: string | null;
  // Dipanggil setelah pengeluaran berhasil disimpan agar rekap/riwayat terbarui
  onSuccess?: () => void;
}

// Mengambil tanggal hari ini dalam zona waktu Asia/Jakarta (format YYYY-MM-DD)
function getTodayJakartaDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default function ExpenseForm({ userId, onSuccess }: ExpenseFormProps) {
  // Kategori pengeluaran: 'bahan_harian' atau 'perlengkapan'
  const [category, setCategory] = useState<ExpenseCategory>("bahan_harian");
  // Nama item pengeluaran (misalnya: Semangka, Es Batu, Cup Plastik, Sedotan)
  const [itemName, setItemName] = useState("");
  // Jumlah/kuantitas item
  const [quantity, setQuantity] = useState<string>("1");
  // Harga satuan item dalam Rupiah
  const [unitCost, setUnitCost] = useState<string>("");
  // Tanggal pengeluaran dipakai untuk rekap harian, mingguan, dan bulanan
  const [expenseDate, setExpenseDate] = useState<string>(() => getTodayJakartaDate());
  // Catatan tambahan (opsional)
  const [note, setNote] = useState("");
  // Status proses simpan ke Supabase
  const [submitting, setSubmitting] = useState(false);
  // Pesan feedback sukses atau error
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Menghitung total nominal pengeluaran (quantity * unit_cost) secara otomatis
  const totalAmount = useMemo(() => {
    const qty = parseFloat(quantity);
    const cost = parseFloat(unitCost);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(cost) || cost < 0) {
      return 0;
    }
    return qty * cost;
  }, [quantity, unitCost]);

  // Menyimpan data pengeluaran ke tabel `public.expenses`
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const qtyNum = parseFloat(quantity);
    const costNum = parseFloat(unitCost);

    if (!itemName.trim()) {
      setFeedback({ type: "error", text: "Nama bahan atau perlengkapan wajib diisi." });
      return;
    }

    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFeedback({ type: "error", text: "Jumlah item harus lebih dari 0." });
      return;
    }

    if (!Number.isFinite(costNum) || costNum < 0) {
      setFeedback({ type: "error", text: "Harga satuan tidak boleh bernilai negatif." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const { error } = await supabase.from("expenses").insert({
        created_by: userId,
        category,
        item_name: itemName.trim(),
        quantity: qtyNum,
        unit_cost: costNum,
        amount: qtyNum * costNum,
        expense_date: expenseDate || getTodayJakartaDate(),
        note: note.trim() || null,
      });

      if (error) {
        throw new Error(error.message || "Gagal menyimpan data pengeluaran.");
      }

      // Reset input form setelah berhasil disimpan
      setItemName("");
      setQuantity("1");
      setUnitCost("");
      setNote("");
      setFeedback({
        type: "success",
        text: `Pengeluaran (${formatRupiah(qtyNum * costNum)}) berhasil dicatat.`,
      });

      onSuccess?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan.";
      setFeedback({ type: "error", text: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 sm:p-6 space-y-5"
    >
      {/* Judul form */}
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
          <WalletCards className="w-5 h-5" />
        </span>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800">
            Catat Pengeluaran Operasional
          </h2>
          <p className="text-xs text-slate-500">
            Pisahkan pengeluaran <strong className="text-slate-700">Bahan Harian</strong> dan{" "}
            <strong className="text-slate-700">Perlengkapan</strong>.
          </p>
        </div>
      </div>

      {/* Kategori & tanggal pengeluaran */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="expense-category" className="block text-xs font-semibold text-slate-700">
            Kategori Pengeluaran
          </label>
          <select
            id="expense-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          >
            <option value="bahan_harian">Bahan Harian</option>
            <option value="perlengkapan">Perlengkapan</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="expense-date" className="block text-xs font-semibold text-slate-700">
            Tanggal Pengeluaran
          </label>
          <input
            id="expense-date"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Nama item */}
      <div className="space-y-1.5">
        <label htmlFor="expense-item-name" className="block text-xs font-semibold text-slate-700">
          Nama Bahan / Perlengkapan
        </label>
        <input
          id="expense-item-name"
          type="text"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder={
            category === "bahan_harian"
              ? "Contoh: Semangka merah, es batu, susu UHT"
              : "Contoh: Cup plastik 16oz, sedotan, plastik kresek"
          }
          required
          disabled={submitting}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
        />
      </div>

      {/* Jumlah & harga satuan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="expense-qty" className="block text-xs font-semibold text-slate-700">
            Jumlah / Qty
          </label>
          <input
            id="expense-qty"
            type="number"
            step="any"
            min="0.01"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="expense-unit-cost" className="block text-xs font-semibold text-slate-700">
            Harga Satuan (Rp)
          </label>
          <input
            id="expense-unit-cost"
            type="number"
            step="any"
            min="0"
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
            placeholder="Contoh: 15000"
            required
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Catatan opsional */}
      <div className="space-y-1.5">
        <label htmlFor="expense-note" className="block text-xs font-semibold text-slate-700">
          Catatan (Opsional)
        </label>
        <input
          id="expense-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Contoh: belanja di pasar pagi"
          disabled={submitting}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
        />
      </div>

      {/* Total pengeluaran otomatis */}
      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 flex items-center justify-between">
        <span className="text-xs sm:text-sm text-slate-600">Total Pengeluaran</span>
        <span className="text-base sm:text-lg font-extrabold text-emerald-700">
          {formatRupiah(totalAmount)}
        </span>
      </div>

      {/* Pesan status simpan */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {feedback.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tombol simpan pengeluaran */}
      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Menyimpan Pengeluaran...
          </>
        ) : (
          "Simpan Pengeluaran"
        )}
      </button>
    </form>
  );
}