// Peran pengguna yang diizinkan pada sistem Es WatMel
export type UserRole = "admin" | "kasir";

// Metode pembayaran yang didukung saat pencatatan transaksi penjualan
export type PaymentMethod = "tunai" | "qris" | "transfer";

// Kategori pengeluaran sesuai kebutuhan operasional klien
export type ExpenseCategory = "bahan_harian" | "perlengkapan";

// Jenis periode rekap laporan keuangan dan penjualan
export type RecapPeriod = "daily" | "weekly" | "monthly";

// Merepresentasikan baris data pada tabel public.profiles
export interface Profile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  dashboard_label: string;
}

// Merepresentasikan varian Es WatMel pada tabel public.products (diatur oleh admin)
export interface Product {
  id: number;
  name: string;
  price: number;
  is_active: boolean;
  image_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

// Struktur item varian yang dipilih di form transaksi kasir sebelum disimpan ke transaction_items
export interface TransactionItemInput {
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

// Merepresentasikan baris data pengeluaran pada tabel public.expenses
export interface Expense {
  id: number;
  created_by: string | null;
  category: ExpenseCategory;
  item_name: string;
  quantity: number;
  unit_cost: number;
  amount: number;
  expense_date: string;
  evidence_url: string | null;
  note: string | null;
  created_at: string;
}

// Struktur baris hasil query rekap harian, mingguan, dan bulanan untuk KPI, grafik Recharts, dan tabel
export interface RecapRow {
  periode: string;
  jumlah_transaksi: number;
  pemasukan: number;
  pengeluaran_bahan_harian: number;
  pengeluaran_perlengkapan: number;
  total_pengeluaran: number;
  selisih_bersih: number;
}