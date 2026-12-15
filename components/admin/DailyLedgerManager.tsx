"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";
import { Expense } from "@/lib/types";

interface DailyLedgerManagerProps {
  userId?: string | null;
  onSuccess?: () => Promise<void> | void;
}

interface ExpenseRowInput {
  id: number;
  keterangan: string;
  nominal: string;
}

interface ManualIncomeEntry {
  id: string;
  date: string;
  tunai: number;
  qris: number;
  transfer: number;
  total: number;
  note?: string;
}

interface PersistedDailyMeta {
  stokCupAwal: string;
  sisaCupAkhir: string;
  catatanList: string[];
}

type HistoryFilter = "all" | "income" | "expense";

const HARI_INDO = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const MANUAL_INCOME_STORAGE_KEY = "es-watmel-manual-income-ledger";

function getTodayWibDate(): string {
  const now = new Date();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  return new Date(now.getTime() + wibOffsetMs).toISOString().slice(0, 10);
}

function getHariFromDate(dateStr: string): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return "-";
  const dateObj = new Date(Date.UTC(y, m - 1, d));
  return HARI_INDO[dateObj.getUTCDay()] || "-";
}

function createInitialExpenseRows(count = 4): ExpenseRowInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    keterangan: "",
    nominal: "",
  }));
}

function getMetaStorageKey(dateStr: string): string {
  return `es-watmel-daily-ledger:${dateStr}`;
}

export default function DailyLedgerManager({
  userId = null,
  onSuccess,
}: DailyLedgerManagerProps) {
  const [tanggal, setTanggal] = useState<string>(() => getTodayWibDate());
  const hari = useMemo(() => getHariFromDate(tanggal), [tanggal]);

  // Blok Stok Cup
  const [stokCupAwal, setStokCupAwal] = useState<string>("");
  const [sisaCupAkhir, setSisaCupAkhir] = useState<string>("");

  // Blok Pemasukan (Penjualan): Tunai, QRIS, dan Transfer
  const [pemasukanTunai, setPemasukanTunai] = useState<string>("");
  const [pemasukanQris, setPemasukanQris] = useState<string>("");
  const [pemasukanTransfer, setPemasukanTransfer] = useState<string>("");
  const [loadingSalesForDate, setLoadingSalesForDate] = useState<boolean>(false);

  // Riwayat pemasukan manual tersimpan per tanggal
  const [manualIncomes, setManualIncomes] = useState<ManualIncomeEntry[]>([]);

  // Blok Pengeluaran Harian (multi-baris)
  const [expenseRows, setExpenseRows] = useState<ExpenseRowInput[]>(() =>
    createInitialExpenseRows(4)
  );

  // Blok Catatan singkat
  const [catatanList, setCatatanList] = useState<string[]>(["", "", "", ""]);

  // Riwayat pengeluaran tersimpan di Supabase untuk tanggal terpilih
  const [savedExpenses, setSavedExpenses] = useState<Expense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState<boolean>(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState<number | string | null>(
    null
  );

  // Bar kontrol filter riwayat
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [historySearch, setHistorySearch] = useState<string>("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Memuat riwayat pemasukan manual dari localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(MANUAL_INCOME_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setManualIncomes(parsed as ManualIncomeEntry[]);
        }
      }
    } catch {
      // Abaikan error storage
    }
  }, []);

  const persistManualIncomes = useCallback((nextItems: ManualIncomeEntry[]) => {
    setManualIncomes(nextItems);
    try {
      localStorage.setItem(MANUAL_INCOME_STORAGE_KEY, JSON.stringify(nextItems));
    } catch {
      // Abaikan error storage
    }
  }, []);

  // Memuat Stok Cup & Catatan tersimpan lokal untuk tanggal yang dipilih
  useEffect(() => {
    if (!tanggal) return;
    try {
      const raw = localStorage.getItem(getMetaStorageKey(tanggal));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedDailyMeta>;
        setStokCupAwal(typeof parsed.stokCupAwal === "string" ? parsed.stokCupAwal : "");
        setSisaCupAkhir(typeof parsed.sisaCupAkhir === "string" ? parsed.sisaCupAkhir : "");
        setCatatanList(
          Array.isArray(parsed.catatanList) && parsed.catatanList.length > 0
            ? parsed.catatanList
            : ["", "", "", ""]
        );
      } else {
        setStokCupAwal("");
        setSisaCupAkhir("");
        setCatatanList(["", "", "", ""]);
      }
    } catch {
      setStokCupAwal("");
      setSisaCupAkhir("");
      setCatatanList(["", "", "", ""]);
    }
  }, [tanggal]);

  // Menyimpan perubahan Stok Cup & Catatan per tanggal ke localStorage
  useEffect(() => {
    if (!tanggal) return;
    try {
      const hasAnyMeta =
        stokCupAwal.trim() !== "" ||
        sisaCupAkhir.trim() !== "" ||
        catatanList.some((c) => c.trim() !== "");

      const key = getMetaStorageKey(tanggal);
      if (!hasAnyMeta) {
        localStorage.removeItem(key);
        return;
      }

      const payload: PersistedDailyMeta = {
        stokCupAwal,
        sisaCupAkhir,
        catatanList,
      };
      localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // Abaikan error penyimpanan lokal
    }
  }, [tanggal, stokCupAwal, sisaCupAkhir, catatanList]);

  // Mengambil ringkasan transaksi penjualan pada tanggal terpilih per metode pembayaran
  const syncSalesForDate = useCallback(async (targetDate: string) => {
    if (!targetDate) return;
    setLoadingSalesForDate(true);
    try {
      const startIso = `${targetDate}T00:00:00+07:00`;
      const endIso = `${targetDate}T23:59:59.999+07:00`;

      const { data, error } = await supabase
        .from("transactions")
        .select("payment_method, total_amount")
        .gte("sold_at", startIso)
        .lte("sold_at", endIso);

      if (!error && data) {
        let tunai = 0;
        let qris = 0;
        let transfer = 0;
        for (const tx of data as Array<{ payment_method: string; total_amount: number }>) {
          const amt = Number(tx.total_amount) || 0;
          const method = (tx.payment_method || "").toLowerCase();
          if (method === "tunai") {
            tunai += amt;
          } else if (method === "qris") {
            qris += amt;
          } else if (method === "transfer") {
            transfer += amt;
          }
        }
        setPemasukanTunai(tunai > 0 ? String(tunai) : "");
        setPemasukanQris(qris > 0 ? String(qris) : "");
        setPemasukanTransfer(transfer > 0 ? String(transfer) : "");
      }
    } finally {
      setLoadingSalesForDate(false);
    }
  }, []);

  // Mengambil daftar pengeluaran yang sudah tersimpan di Supabase untuk tanggal terpilih
  const loadSavedExpensesForDate = useCallback(async (targetDate: string) => {
    if (!targetDate) return;
    setLoadingExpenses(true);
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("expense_date", targetDate)
        .order("id", { ascending: false });

      if (!error && data) {
        setSavedExpenses(data as Expense[]);
      }
    } finally {
      setLoadingExpenses(false);
    }
  }, []);

  useEffect(() => {
    syncSalesForDate(tanggal);
    loadSavedExpensesForDate(tanggal);
  }, [tanggal, syncSalesForDate, loadSavedExpensesForDate]);

  // Kalkulasi otomatis
  const cupTerjual = useMemo(() => {
    const awal = Number(stokCupAwal) || 0;
    const akhir = Number(sisaCupAkhir) || 0;
    return Math.max(0, awal - akhir);
  }, [stokCupAwal, sisaCupAkhir]);

  const tunaiNum = Number(pemasukanTunai) || 0;
  const qrisNum = Number(pemasukanQris) || 0;
  const transferNum = Number(pemasukanTransfer) || 0;

  const manualIncomeForSelectedDate = useMemo(() => {
    return manualIncomes
      .filter((item) => item.date === tanggal)
      .reduce((sum, item) => sum + item.total, 0);
  }, [manualIncomes, tanggal]);

  const totalPemasukan = useMemo(() => {
    return tunaiNum + qrisNum + transferNum + manualIncomeForSelectedDate;
  }, [tunaiNum, qrisNum, transferNum, manualIncomeForSelectedDate]);

  const draftPengeluaran = useMemo(() => {
    return expenseRows.reduce((sum, row) => sum + (Number(row.nominal) || 0), 0);
  }, [expenseRows]);

  const tersimpanPengeluaran = useMemo(() => {
    return savedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [savedExpenses]);

  const totalPengeluaran = useMemo(() => {
    return draftPengeluaran + tersimpanPengeluaran;
  }, [draftPengeluaran, tersimpanPengeluaran]);

  const sisaKasBersih = useMemo(() => {
    return totalPemasukan - totalPengeluaran;
  }, [totalPemasukan, totalPengeluaran]);

  // Persentase bar arus kas (Pemasukan vs Pengeluaran)
  const cashflowRatio = useMemo(() => {
    const combined = totalPemasukan + totalPengeluaran;
    if (combined <= 0) {
      return { incomePct: 0, expensePct: 0 };
    }
    const incomePct = Math.round((totalPemasukan / combined) * 100);
    return {
      incomePct,
      expensePct: Math.max(0, 100 - incomePct),
    };
  }, [totalPemasukan, totalPengeluaran]);

  const handleUpdateExpenseRow = (
    id: number,
    field: "keterangan" | "nominal",
    value: string
  ) => {
    setExpenseRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddExpenseRow = () => {
    setExpenseRows((prev) => {
      const nextId = prev.length > 0 ? Math.max(...prev.map((r) => r.id)) + 1 : 1;
      return [...prev, { id: nextId, keterangan: "", nominal: "" }];
    });
  };

  const handleRemoveExpenseRow = (id: number) => {
    setExpenseRows((prev) => {
      if (prev.length <= 1) {
        return [{ id: prev[0]?.id ?? 1, keterangan: "", nominal: "" }];
      }
      return prev.filter((row) => row.id !== id);
    });
  };

  const handleUpdateCatatan = (index: number, value: string) => {
    setCatatanList((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const handleSavePemasukanKeRiwayat = () => {
    setFeedback(null);
    const subtotal = tunaiNum + qrisNum + transferNum;
    if (subtotal <= 0) {
      setFeedback({
        type: "error",
        message: "Isi nominal Tunai, QRIS, atau Transfer terlebih dahulu untuk masuk ke riwayat.",
      });
      return;
    }

    const parts: string[] = [];
    if (tunaiNum > 0) parts.push(`Tunai ${formatRupiah(tunaiNum)}`);
    if (qrisNum > 0) parts.push(`QRIS ${formatRupiah(qrisNum)}`);
    if (transferNum > 0) parts.push(`Transfer ${formatRupiah(transferNum)}`);

    const newEntry: ManualIncomeEntry = {
      id: `${tanggal}-${Date.now()}`,
      date: tanggal,
      tunai: tunaiNum,
      qris: qrisNum,
      transfer: transferNum,
      total: subtotal,
      note: parts.join(" • "),
    };

    persistManualIncomes([newEntry, ...manualIncomes]);
    setPemasukanTunai("");
    setPemasukanQris("");
    setPemasukanTransfer("");
    setFeedback({
      type: "success",
      message: `Pemasukan ${formatRupiah(subtotal)} (${parts.join(", ")}) masuk ke riwayat ${tanggal}.`,
    });
  };

  const handleDeleteManualIncome = (id: string) => {
    const next = manualIncomes.filter((item) => item.id !== id);
    persistManualIncomes(next);
    setFeedback({
      type: "success",
      message: "Catatan pemasukan dihapus dari riwayat.",
    });
  };

  const handleSavePengeluaranHarian = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const validRows = expenseRows
      .map((row) => ({
        keterangan: row.keterangan.trim(),
        nominal: Number(row.nominal) || 0,
      }))
      .filter((row) => row.keterangan.length > 0 || row.nominal > 0);

    if (validRows.length === 0) {
      setFeedback({
        type: "error",
        message: "Isi minimal satu baris Keterangan dan Nominal pada Pengeluaran Harian.",
      });
      return;
    }

    const invalidRow = validRows.find((r) => !r.keterangan || r.nominal <= 0);
    if (invalidRow) {
      setFeedback({
        type: "error",
        message: "Setiap baris yang diisi harus punya Keterangan dan Nominal > Rp 0.",
      });
      return;
    }

    const batchTotal = validRows.reduce((sum, r) => sum + r.nominal, 0);
    const catatanGabungan = catatanList
      .map((c) => c.trim())
      .filter(Boolean)
      .join(" | ");

    setSaving(true);
    try {
      const payload = validRows.map((row) => ({
        created_by: userId,
        category: "bahan_harian",
        expense_date: tanggal,
        item_name: row.keterangan,
        unit_cost: row.nominal,
        amount: row.nominal,
        note: catatanGabungan || null,
      }));

      const { error } = await supabase.from("expenses").insert(payload);
      if (error) {
        throw new Error(error.message);
      }

      setExpenseRows(createInitialExpenseRows(4));
      setFeedback({
        type: "success",
        message: `${validRows.length} pengeluaran (${formatRupiah(
          batchTotal
        )}) tersimpan ke riwayat & rekap ${tanggal}.`,
      });

      await Promise.all([loadSavedExpensesForDate(tanggal), onSuccess?.()]);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menyimpan pengeluaran.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSavedExpense = async (item: Expense) => {
    setFeedback(null);
    setDeletingExpenseId(item.id);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", item.id);
      if (error) {
        throw new Error(error.message);
      }

      setFeedback({
        type: "success",
        message: `"${item.item_name}" dihapus dari riwayat.`,
      });

      await Promise.all([loadSavedExpensesForDate(tanggal), onSuccess?.()]);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal menghapus pengeluaran.",
      });
    } finally {
      setDeletingExpenseId(null);
    }
  };

  // Gabungan riwayat pemasukan (manual tanggal terpilih) & pengeluaran tersimpan tanggal terpilih
  const combinedHistory = useMemo(() => {
    const incomeRows = manualIncomes
      .filter((inc) => inc.date === tanggal)
      .map((inc) => ({
        uid: `inc-${inc.id}`,
        type: "income" as const,
        title: "Pemasukan Harian",
        subtitle: inc.note || "Tunai / QRIS / Transfer",
        amount: inc.total,
        canDelete: true,
        onDelete: () => handleDeleteManualIncome(inc.id),
        deleting: false,
      }));

    const expenseListRows = savedExpenses.map((exp) => ({
      uid: `exp-${exp.id}`,
      type: "expense" as const,
      title: exp.item_name,
      subtitle: exp.note ? `Catatan: ${exp.note}` : `Pengeluaran • ${exp.expense_date}`,
      amount: Number(exp.amount) || 0,
      canDelete: true,
      onDelete: () => handleDeleteSavedExpense(exp),
      deleting: deletingExpenseId === exp.id,
    }));

    const all = [...incomeRows, ...expenseListRows];
    const query = historySearch.trim().toLowerCase();

    return all.filter((item) => {
      if (historyFilter !== "all" && item.type !== historyFilter) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.subtitle.toLowerCase().includes(query)
      );
    });
  }, [
    manualIncomes,
    savedExpenses,
    tanggal,
    historyFilter,
    historySearch,
    deletingExpenseId,
  ]);

  const inputNumClass =
    "h-8 w-28 sm:w-32 rounded-md border border-slate-200 bg-white px-2 text-right text-xs font-semibold text-slate-800 tabular-nums focus:border-slate-400 focus:outline-none";

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleSavePengeluaranHarian} className="space-y-4">
        {/* Baris Atas Ringkas: Judul + Tanggal & Hari */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Catatan Harian</h2>
            <p className="text-[11px] text-slate-500">
              Stok cup, pemasukan, pengeluaran harian, bar arus kas, dan riwayat
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-semibold text-slate-500">{hari}</span>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              aria-label="Tanggal catatan harian"
              className="h-8 rounded-md border border-slate-200 bg-slate-50/70 px-2 text-xs font-semibold text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-50/80 text-emerald-800 border-emerald-200"
                : "bg-rose-50/80 text-rose-700 border-rose-200"
            }`}
          >
            {feedback.type === "success" && (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Grid Utama Minimalis 2 Kolom */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Kolom Kiri (5): Stok Cup + Rekap Harian & Bar + Catatan */}
          <div className="lg:col-span-5 space-y-4">
            {/* Stok Cup */}
            <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-800">Stok Cup</span>
                <span className="text-[11px] text-slate-400">Awal − Akhir</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Stok Cup Awal</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={stokCupAwal}
                    onChange={(e) => setStokCupAwal(e.target.value)}
                    placeholder="0"
                    className={inputNumClass}
                  />
                  <span className="text-[11px] text-slate-400 w-6">cup</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Sisa Cup Akhir</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={sisaCupAkhir}
                    onChange={(e) => setSisaCupAkhir(e.target.value)}
                    placeholder="0"
                    className={inputNumClass}
                  />
                  <span className="text-[11px] text-slate-400 w-6">cup</span>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Cup Terjual</span>
                <span className="font-bold text-rose-600 tabular-nums">{cupTerjual} cup</span>
              </div>
            </section>

            {/* Rekap Harian + Bar Proporsi Pemasukan vs Pengeluaran */}
            <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
                <span className="font-bold text-slate-800">Rekap Harian</span>
                <span className="text-[11px] text-slate-400 tabular-nums">{tanggal}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-600">Total Pemasukan</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(totalPemasukan)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-600">Total Pengeluaran</span>
                <span className="font-semibold text-rose-600 tabular-nums">
                  {formatRupiah(totalPengeluaran)}
                </span>
              </div>

              {/* Bar proporsi Pemasukan vs Pengeluaran */}
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Masuk {cashflowRatio.incomePct}%</span>
                  <span>Keluar {cashflowRatio.expensePct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="bg-emerald-500 transition-all duration-300"
                    style={{ width: `${cashflowRatio.incomePct}%` }}
                  />
                  <div
                    className="bg-rose-500 transition-all duration-300"
                    style={{ width: `${cashflowRatio.expensePct}%` }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 flex items-center justify-between">
                <span className="font-bold text-slate-800">Sisa Kas Bersih</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    sisaKasBersih >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {formatRupiah(sisaKasBersih)}
                </span>
              </div>
            </section>

            {/* Catatan */}
            <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
              <div className="border-b border-slate-100 pb-1.5">
                <span className="font-bold text-slate-800">Catatan</span>
              </div>

              <div className="space-y-1.5">
                {catatanList.map((noteItem, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={noteItem}
                    onChange={(e) => handleUpdateCatatan(idx, e.target.value)}
                    placeholder={`Catatan ${idx + 1} (opsional)`}
                    className="h-7 w-full border-b border-slate-100 px-1 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                  />
                ))}
              </div>
            </section>
          </div>

          {/* Kolom Kanan (7): Pemasukan + Pengeluaran Harian */}
          <div className="lg:col-span-7 space-y-4">
            {/* Pemasukan (Penjualan) */}
            <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-800">Pemasukan (Penjualan)</span>
                {loadingSalesForDate && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Loader2 className="w-3 h-3 animate-spin" /> Sinkron...
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Tunai</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Rp</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={pemasukanTunai}
                    onChange={(e) => setPemasukanTunai(e.target.value)}
                    placeholder="0"
                    className={inputNumClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">QRIS</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Rp</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={pemasukanQris}
                    onChange={(e) => setPemasukanQris(e.target.value)}
                    placeholder="0"
                    className={inputNumClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Transfer</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Rp</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={pemasukanTransfer}
                    onChange={(e) => setPemasukanTransfer(e.target.value)}
                    placeholder="0"
                    className={inputNumClass}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-700">Total Pemasukan</span>
                  {manualIncomeForSelectedDate > 0 && (
                    <span className="block text-[10px] text-emerald-700">
                      Termasuk riwayat input {formatRupiah(manualIncomeForSelectedDate)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-rose-600 tabular-nums">
                    {formatRupiah(totalPemasukan)}
                  </span>
                  <button
                    type="button"
                    onClick={handleSavePemasukanKeRiwayat}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    + Riwayat
                  </button>
                </div>
              </div>
            </section>

            {/* Pengeluaran Harian */}
            <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-800">Pengeluaran Harian</span>
                <button
                  type="button"
                  onClick={handleAddExpenseRow}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Baris</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-[380px]">
                  <thead>
                    <tr className="text-[11px] text-slate-400 border-b border-slate-100">
                      <th className="py-1.5 px-1.5 text-left font-semibold w-8">No</th>
                      <th className="py-1.5 px-1.5 text-left font-semibold">Keterangan</th>
                      <th className="py-1.5 px-1.5 text-right font-semibold w-36">Nominal</th>
                      <th className="py-1.5 px-1 w-7" aria-label="Hapus" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenseRows.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="py-1.5 px-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.keterangan}
                            onChange={(e) =>
                              handleUpdateExpenseRow(row.id, "keterangan", e.target.value)
                            }
                            placeholder="Keterangan pengeluaran"
                            className="h-8 w-full rounded-md border border-slate-200 px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <div className="flex items-center justify-end gap-1">
                            <span className="text-[11px] text-slate-400">Rp</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={row.nominal}
                              onChange={(e) =>
                                handleUpdateExpenseRow(row.id, "nominal", e.target.value)
                              }
                              placeholder="0"
                              className="h-8 w-24 sm:w-28 rounded-md border border-slate-200 px-2 text-right text-xs font-semibold text-slate-800 tabular-nums focus:border-slate-400 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-1.5 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveExpenseRow(row.id)}
                            aria-label={`Hapus baris ${idx + 1}`}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  Total Pengeluaran ({tanggal})
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {formatRupiah(totalPengeluaran)}
                </span>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan Pengeluaran</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </form>

      {/* Bar Filter & Riwayat Pemasukan / Pengeluaran Terorganisir */}
      <section className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <span className="font-bold text-slate-800">
              Riwayat Pemasukan & Pengeluaran ({tanggal})
            </span>
            <p className="text-[11px] text-slate-400">
              {combinedHistory.length} item tercatat pada {hari}, {tanggal}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bar tab filter jenis riwayat */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "income", label: "Pemasukan" },
                  { id: "expense", label: "Pengeluaran" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    historyFilter === tab.id
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Cari riwayat..."
              className="h-7 w-32 sm:w-40 rounded-md border border-slate-200 px-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => {
                syncSalesForDate(tanggal);
                loadSavedExpensesForDate(tanggal);
              }}
              disabled={loadingExpenses || loadingSalesForDate}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  loadingExpenses || loadingSalesForDate ? "animate-spin" : ""
                }`}
              />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>

        {loadingExpenses && combinedHistory.length === 0 ? (
          <div className="py-5 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Memuat riwayat...</span>
          </div>
        ) : combinedHistory.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">
            Belum ada riwayat pemasukan atau pengeluaran pada {tanggal}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {combinedHistory.map((item) => {
              const isIncome = item.type === "income";
              return (
                <div
                  key={item.uid}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        isIncome
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-bold tabular-nums ${
                        isIncome ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatRupiah(item.amount)}
                    </span>

                    {item.canDelete && (
                      <button
                        type="button"
                        disabled={item.deleting}
                        onClick={item.onDelete}
                        aria-label={`Hapus ${item.title}`}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-50"
                      >
                        {item.deleting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}