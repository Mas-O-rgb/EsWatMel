import { ExpenseCategory, PaymentMethod, RecapPeriod } from "./types";

// Memformat angka nominal menjadi format mata uang Rupiah (contoh: Rp 15.000)
export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

// Mengubah kode kategori pengeluaran dari database menjadi label bahasa Indonesia yang rapi
export function formatExpenseCategory(category: ExpenseCategory): string {
  return category === "bahan_harian" ? "Bahan Harian" : "Perlengkapan";
}

// Mengubah kode metode pembayaran menjadi label yang rapi
export function formatPaymentMethod(method: string): string {
  const normalized = (method || "").toLowerCase() as PaymentMethod;
  if (normalized === "qris") return "QRIS";
  if (normalized === "transfer") return "Transfer";
  return "Tunai";
}

// Memformat tanggal periode rekap (harian, mingguan, bulanan) dengan zona waktu Asia/Jakarta
export function formatPeriodLabel(dateStr: string, period: RecapPeriod): string {
  const parsed = new Date(`${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  if (period === "monthly") {
    return new Intl.DateTimeFormat("id-ID", {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(parsed);
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: period === "weekly" ? "numeric" : undefined,
    timeZone: "Asia/Jakarta",
  }).format(parsed);
}

export interface TrendRow {
  periode: string;
  label: string;
  pemasukan: number;
  pengeluaran: number;
  labaKotor: number;
  deltaLaba: number;
}

// Menghitung data tren & selisih perubahan laba kotor antar periode berurutan
export function buildTrendData(
  rows: Array<{
    periode: string;
    pemasukan: number;
    total_pengeluaran: number;
  }>,
  period: RecapPeriod
): TrendRow[] {
  const sorted = [...rows].sort((a, b) => a.periode.localeCompare(b.periode));
  let prevLaba: number | null = null;

  return sorted.map((row) => {
    const pemasukan = Number(row.pemasukan) || 0;
    const pengeluaran = Number(row.total_pengeluaran) || 0;
    const labaKotor = pemasukan - pengeluaran;
    const deltaLaba = prevLaba === null ? 0 : labaKotor - prevLaba;
    prevLaba = labaKotor;

    return {
      periode: row.periode,
      label: formatPeriodLabel(row.periode, period),
      pemasukan,
      pengeluaran,
      labaKotor,
      deltaLaba,
    };
  });
}

// ============================================================================
// Helper Tanggal & Waktu Operasional (WIB / Asia/Jakarta)
// Dipakai oleh SaleForm & ExpenseForm agar fitur backdate selalu akurat
// mengikuti zona waktu lokal dan tidak bergeser karena timezone server/browser.
// ============================================================================

/** Mengembalikan tanggal hari ini format YYYY-MM-DD sesuai zona waktu WIB */
export function getTodayWibDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Mengembalikan jam saat ini format HH:mm (24 jam) sesuai zona waktu WIB */
export function getCurrentWibTime(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

/**
 * Menggabungkan tanggal (YYYY-MM-DD) dan jam (HH:mm) lokal WIB (+07:00)
 * menjadi ISO string UTC untuk disimpan ke kolom timestamptz Supabase (`sold_at`).
 */
export function toWibIsoString(dateStr: string, timeStr = "12:00"): string {
  const safeTime = /^\d{2}:\d{2}$/.test(timeStr) ? `${timeStr}:00` : "12:00:00";
  return new Date(`${dateStr}T${safeTime}+07:00`).toISOString();
}