"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  ChevronUp,
  CreditCard,
  CupSoda,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import {
  formatRupiah,
  getCurrentWibTime,
  getTodayWibDate,
  toWibIsoString,
} from "@/lib/formatters";
import { PaymentMethod, Product } from "@/lib/types";

interface SaleFormProps {
  products: Product[];
  userId: string | null;
  onSuccess?: () => void;
  darkMode?: boolean;
}

export default function SaleForm({
  products,
  userId,
  onSuccess,
  darkMode = false,
}: SaleFormProps) {
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("tunai");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Tanggal hari ini (WIB) untuk default & batas maksimal input (tidak boleh masa depan)
  const todayWib = getTodayWibDate();

  // Mode tanggal transaksi: "in_date" (hari ini) atau "backdate" (tanggal mundur)
  const [dateMode, setDateMode] = useState<"in_date" | "backdate">("in_date");
  const [soldDate, setSoldDate] = useState<string>(todayWib);
  const [soldTime, setSoldTime] = useState<string>(getCurrentWibTime());

  const isBackdated = dateMode === "backdate" && soldDate < todayWib;

  // Drawer/popup panel Item Dipilih khusus ukuran layar kecil (< lg)
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Menyimpan ID produk yang URL fotonya gagal dimuat agar jatuh ke fallback ikon
  const [brokenImageIds, setBrokenImageIds] = useState<Record<number, boolean>>({});

  // Toast notifikasi pojok kanan atas
  const [toast, setToast] = useState<{
    type: "success" | "error";
    title: string;
    subtitle?: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeProducts = useMemo(
    () => products.filter((product) => product.is_active),
    [products]
  );

  // Filter varian berdasarkan kata kunci pencarian (nama atau kode WM-xxx)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeProducts;

    return activeProducts.filter(
      (product) =>
        product.name.toLowerCase().includes(q) ||
        `wm-${String(product.id).padStart(3, "0")}`.includes(q)
    );
  }, [activeProducts, searchQuery]);

  const setProductQty = (productId: number, nextQty: number, productName?: string) => {
    const clamped = Math.max(0, nextQty);
    const prevQty = quantities[productId] || 0;

    setQuantities((prev) => {
      if (clamped === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: clamped };
    });

    if (clamped > prevQty && productName) {
      setToast({
        type: "success",
        title: "Produk berhasil ditambahkan",
        subtitle: `${productName} (x${clamped})`,
      });
    }
  };

  const handleClearCart = () => {
    setQuantities({});
    setNote("");
  };

  const { selectedItems, subtotalAmount, totalCups } = useMemo(() => {
    const items = activeProducts
      .map((product) => {
        const qty = quantities[product.id] || 0;
        const unitPrice = Number(product.price) || 0;
        return {
          product_id: product.id,
          product_name: product.name,
          code: `WM-${String(product.id).padStart(3, "0")}`,
          quantity: qty,
          unit_price: unitPrice,
          subtotal: qty * unitPrice,
        };
      })
      .filter((item) => item.quantity > 0);

    return {
      selectedItems: items,
      subtotalAmount: items.reduce((sum, item) => sum + item.subtotal, 0),
      totalCups: items.reduce((sum, item) => sum + item.quantity, 0),
    };
  }, [activeProducts, quantities]);

  const handleCheckout = async () => {
    if (submitting || selectedItems.length === 0) return;
    setSubmitting(true);

    try {
      // Gunakan waktu WIB saat ini bila In Date, atau tanggal/jam pilihan bila Backdate
      const effectiveDate = dateMode === "in_date" ? getTodayWibDate() : soldDate;
      const effectiveTime = dateMode === "in_date" ? getCurrentWibTime() : soldTime;
      const soldAtIso = toWibIsoString(effectiveDate, effectiveTime);

      const { data: txData, error: txError } = await supabase
        .from("transactions")
        .insert({
          total_amount: subtotalAmount,
          payment_method: paymentMethod,
          note: note.trim() || null,
          created_by: userId ?? null,
          sold_at: soldAtIso,
        })
        .select("id")
        .single();

      if (txError || !txData) {
        throw new Error(txError?.message || "Gagal membuat transaksi.");
      }

      const itemsPayload = selectedItems.map((item) => ({
        transaction_id: txData.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal,
      }));

      const { error: itemsError } = await supabase
        .from("transaction_items")
        .insert(itemsPayload);

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      setQuantities({});
      setNote("");
      setDateMode("in_date");
      setSoldDate(getTodayWibDate());
      setSoldTime(getCurrentWibTime());
      setMobileCartOpen(false);
      setToast({
        type: "success",
        title: "Pembayaran berhasil diproses",
        subtitle: `${totalCups} cup • ${formatRupiah(subtotalAmount)}`,
      });
      onSuccess?.();
    } catch (err) {
      setToast({
        type: "error",
        title: "Gagal memproses pembayaran",
        subtitle:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyimpan transaksi.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Konten utama panel Item Dipilih (dipakai di panel samping lg+ dan drawer layar kecil)
  const renderCartContent = () => (
    <>
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-rose-600" />
          <h2 className="text-sm sm:text-base font-bold">Item Dipilih</h2>
        </div>
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 tabular-nums">
          {totalCups} item
        </span>
      </div>

      {/* Daftar item yang dipilih */}
      {selectedItems.length === 0 ? (
        <div className="py-10 text-center space-y-1.5 border border-dashed border-slate-200 rounded-xl">
          <p className="text-xs sm:text-sm font-semibold text-slate-500">
            Belum ada item dipilih
          </p>
          <p className="text-[11px] text-slate-400">
            Klik tombol <strong className="text-rose-600">+</strong> pada varian Es WatMel.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {selectedItems.map((item) => (
            <div
              key={item.product_id}
              className="rounded-xl border border-slate-200/80 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold truncate">{item.product_name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {formatRupiah(item.unit_price)} × {item.quantity}
                  </p>
                </div>
                <p className="text-xs sm:text-sm font-bold text-slate-900 shrink-0 tabular-nums">
                  {formatRupiah(item.subtotal)}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setProductQty(item.product_id, item.quantity - 1)}
                    aria-label={`Kurangi ${item.product_name}`}
                    className="w-6 h-6 rounded-md border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProductQty(item.product_id, item.quantity + 1, item.product_name)
                    }
                    aria-label={`Tambah ${item.product_name}`}
                    className="w-6 h-6 rounded-md border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setProductQty(item.product_id, 0)}
                  aria-label={`Hapus ${item.product_name}`}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ringkasan subtotal & total pembayaran */}
      <div className="space-y-2 border-t border-slate-100 pt-3.5 text-xs sm:text-sm">
        <div className="flex items-center justify-between text-slate-500">
          <span>Sub total ({totalCups} item)</span>
          <span className="tabular-nums">{formatRupiah(subtotalAmount)}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="font-bold">Total pembayaran</span>
          <span className="text-lg sm:text-xl font-extrabold text-rose-600 tabular-nums">
            {formatRupiah(subtotalAmount)}
          </span>
        </div>
      </div>

      {/* Pilihan mode tanggal: In Date (hari ini) atau Backdate (tanggal mundur) */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Mode Tanggal Transaksi
          </span>
          {isBackdated && (
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              Backdate
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => {
              setDateMode("in_date");
              setSoldDate(todayWib);
              setSoldTime(getCurrentWibTime());
            }}
            className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
              dateMode === "in_date"
                ? "bg-white text-slate-900 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            In Date (Hari ini)
          </button>
          <button
            type="button"
            onClick={() => setDateMode("backdate")}
            className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
              dateMode === "backdate"
                ? "bg-amber-600 text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Backdate
          </button>
        </div>

        {dateMode === "in_date" ? (
          <p className="text-[11px] text-slate-500">
            Otomatis tercatat sesuai tanggal & jam WIB saat checkout.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <input
              id="sale-date"
              type="date"
              max={todayWib}
              value={soldDate}
              onChange={(e) => setSoldDate(e.target.value || todayWib)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
            <input
              id="sale-time"
              type="time"
              value={soldTime}
              onChange={(e) => setSoldTime(e.target.value || "12:00")}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>
        )}
      </div>

      {/* Pilihan metode pembayaran */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600">Metode pembayaran:</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "tunai", label: "Tunai", icon: Banknote },
              { id: "qris", label: "QRIS", icon: QrCode },
              { id: "transfer", label: "Transfer", icon: CreditCard },
            ] as const
          ).map((method) => {
            const Icon = method.icon;
            const active = paymentMethod === method.id;
            return (
              <button
                key={method.id}
                type="button"
                onClick={() => setPaymentMethod(method.id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "border-rose-600 bg-rose-50 text-rose-600"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{method.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Catatan opsional */}
      <div>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan pesanan (opsional)"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 text-slate-800"
        />
      </div>

      {/* Tombol Bayar & Hapus keranjang */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          disabled={submitting || selectedItems.length === 0}
          onClick={handleCheckout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-rose-700 transition disabled:opacity-50 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memproses...</span>
            </>
          ) : (
            <span>Bayar</span>
          )}
        </button>

        <button
          type="button"
          disabled={submitting || selectedItems.length === 0}
          onClick={handleClearCart}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Hapus keranjang</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="relative pb-20 lg:pb-0">
      {/* Notifikasi toast pojok kanan atas */}
      {toast && (
        <div
          className={`fixed top-20 right-4 sm:right-6 z-40 max-w-xs rounded-xl border px-4 py-3 shadow-lg flex items-start gap-2.5 ${
            toast.type === "success"
              ? darkMode
                ? "bg-slate-900 border-emerald-700 text-emerald-300"
                : "bg-white border-emerald-200 text-slate-800"
              : darkMode
              ? "bg-slate-900 border-rose-700 text-rose-300"
              : "bg-white border-rose-200 text-slate-800"
          }`}
        >
          <CheckCircle2
            className={`w-4 h-4 mt-0.5 shrink-0 ${
              toast.type === "success" ? "text-emerald-600" : "text-rose-600"
            }`}
          />
          <div className="min-w-0">
            <p className="text-xs font-bold leading-snug">{toast.title}</p>
            {toast.subtitle && (
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">{toast.subtitle}</p>
            )}
          </div>
        </div>
      )}

      {/* Grid POS berdampingan di layar lg+: Katalog Varian (kiri) + Item Dipilih (kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Kolom Kiri: Pencarian dan Grid Produk */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Search bar + ringkasan cepat jumlah & total */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari varian Es WatMel..."
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 ${
                  darkMode
                    ? "bg-slate-900 border-slate-800 text-white placeholder:text-slate-500"
                    : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400"
                }`}
              />
            </div>

            {/* Badge pantauan cepat jumlah cup & total harga */}
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className={`rounded-xl border px-3.5 py-2 flex items-center justify-between sm:justify-start gap-3 shrink-0 text-left transition cursor-pointer ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-200 hover:border-rose-500/50"
                  : "bg-white border-slate-200/90 text-slate-700 hover:border-rose-300 shadow-2xs"
              }`}
            >
              <span className="text-xs font-semibold text-rose-600 tabular-nums">
                {totalCups} item
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                {formatRupiah(subtotalAmount)}
              </span>
            </button>
          </div>

          {/* Grid kartu varian Es WatMel */}
          {filteredProducts.length === 0 ? (
            <div
              className={`rounded-2xl border border-dashed p-10 text-center text-xs sm:text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-400"
                  : "bg-white border-slate-200 text-slate-500"
              }`}
            >
              Varian Es WatMel tidak ditemukan atau belum ada varian aktif.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
              {filteredProducts.map((product) => {
                const qty = quantities[product.id] || 0;
                const code = `WM-${String(product.id).padStart(3, "0")}`;
                const imageUrl = product.image_url?.trim() || "";
                const showImage = Boolean(imageUrl) && !brokenImageIds[product.id];

                return (
                  <div
                    key={product.id}
                    className={`group rounded-2xl border overflow-hidden flex flex-col justify-between transition ${
                      qty > 0
                        ? "border-rose-500 ring-1 ring-rose-500/30"
                        : darkMode
                        ? "bg-slate-900 border-slate-800 hover:border-slate-700"
                        : "bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs"
                    } ${darkMode ? "bg-slate-900" : "bg-white"}`}
                  >
                    <div>
                      {/* Area foto / visual varian agar seluruh foto terlihat penuh tanpa terpotong */}
                      <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-rose-50 via-white to-emerald-50 p-3 flex items-center justify-center">
                        {showImage ? (
                          <img
                            src={imageUrl}
                            alt={product.name}
                            onError={() =>
                              setBrokenImageIds((prev) => ({
                                ...prev,
                                [product.id]: true,
                              }))
                            }
                            className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-white/90 text-rose-600 flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                            <CupSoda className="w-6 h-6" />
                          </div>
                        )}

                        {qty > 0 && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/90 text-white shadow-2xs">
                            {qty} cup
                          </span>
                        )}
                      </div>

                      {/* Info nama varian & kode */}
                      <div className="p-3.5 pb-2">
                        <h3
                          className={`text-sm font-bold leading-snug line-clamp-1 ${
                            darkMode ? "text-white" : "text-slate-800"
                          }`}
                        >
                          {product.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">{code}</p>
                      </div>
                    </div>

                    {/* Harga & tombol tambah (+) */}
                    <div className="px-3.5 pb-3.5 pt-1 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-rose-600 tabular-nums">
                          {formatRupiah(Number(product.price))}
                        </p>
                        <p className="text-[11px] text-slate-400">Tersedia</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setProductQty(product.id, qty + 1, product.name)}
                        aria-label={`Tambah ${product.name}`}
                        className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 transition cursor-pointer shrink-0 shadow-2xs"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan (layar lg+): Panel Item Dipilih & Pembayaran berdampingan */}
        <aside
          className={`hidden lg:block lg:col-span-5 xl:col-span-4 rounded-2xl border p-5 space-y-4 lg:sticky lg:top-20 ${
            darkMode
              ? "bg-slate-900 border-slate-800 text-slate-100"
              : "bg-white border-slate-200/90 text-slate-800 shadow-2xs"
          }`}
        >
          {renderCartContent()}
        </aside>
      </div>

      {/* Bar pantauan tetap di bagian bawah layar kecil (< lg) agar Item Dipilih selalu mudah diakses */}
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-4 py-3 shadow-lg backdrop-blur-xs ${
          darkMode
            ? "bg-slate-900/95 border-slate-800 text-slate-100"
            : "bg-white/95 border-slate-200 text-slate-800"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 tabular-nums">{totalCups} item dipilih</p>
            <p className="text-sm font-extrabold text-rose-600 tabular-nums truncate">
              {formatRupiah(subtotalAmount)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 text-xs font-bold transition cursor-pointer shrink-0 shadow-2xs"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Item Dipilih</span>
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Popup / Drawer Panel Item Dipilih untuk layar kecil (< lg) */}
      {mobileCartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-2xs p-0 sm:p-4"
          onClick={() => !submitting && setMobileCartOpen(false)}
        >
          <div
            className={`w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border p-5 space-y-4 shadow-2xl ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-200 text-slate-800"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setMobileCartOpen(false)}
                aria-label="Tutup panel Item Dipilih"
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderCartContent()}
          </div>
        </div>
      )}
    </div>
  );
}