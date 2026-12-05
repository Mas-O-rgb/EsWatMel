"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  CupSoda,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";
import { PaymentMethod, Product } from "@/lib/types";

interface SaleFormProps {
  products: Product[];
  userId: string | null;
  onSuccess?: () => void;
  darkMode?: boolean;
}

type CategoryFilter = "all" | "original" | "spesial";

// Klasifikasi ringan berdasarkan nama varian agar filter kategori terasa hidup
function getProductBadge(name: string): { key: "original" | "spesial"; label: string } {
  const lower = name.toLowerCase();
  if (
    lower.includes("original") ||
    lower.includes("classic") ||
    lower.includes("polos") ||
    lower.includes("biasa")
  ) {
    return { key: "original", label: "Original" };
  }
  return { key: "spesial", label: "Spesial" };
}

export default function SaleForm({
  products,
  userId,
  onSuccess,
  darkMode = false,
}: SaleFormProps) {
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("tunai");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Toast notifikasi pojok kanan atas seperti pada referensi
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

  // Filter varian berdasarkan kata kunci pencarian dan kategori
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((product) => {
      const badge = getProductBadge(product.name);
      const matchesCategory = categoryFilter === "all" || badge.key === categoryFilter;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        `wm-${String(product.id).padStart(3, "0")}`.includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [activeProducts, searchQuery, categoryFilter]);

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
          badge: getProductBadge(product.name).label,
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
    if (submitting) return;

    if (selectedItems.length === 0) {
      setToast({
        type: "error",
        title: "Keranjang masih kosong",
        subtitle: "Pilih minimal 1 varian Es WatMel terlebih dahulu.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { data: createdTx, error: txError } = await supabase
        .from("transactions")
        .insert({
          created_by: userId,
          payment_method: paymentMethod,
          total_amount: subtotalAmount,
          note: note.trim() || null,
        })
        .select("id")
        .single();

      if (txError || !createdTx) {
        throw new Error(txError?.message || "Gagal menyimpan transaksi utama.");
      }

      const itemsPayload = selectedItems.map((item) => ({
        transaction_id: createdTx.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal,
      }));

      const { error: itemsError } = await supabase
        .from("transaction_items")
        .insert(itemsPayload);

      if (itemsError) {
        throw new Error(itemsError.message || "Gagal menyimpan item transaksi.");
      }

      setQuantities({});
      setNote("");
      setPaymentMethod("tunai");
      setToast({
        type: "success",
        title: "Pembayaran berhasil dicatat",
        subtitle: `${totalCups} cup • ${formatRupiah(subtotalAmount)}`,
      });

      onSuccess?.();
    } catch (err) {
      setToast({
        type: "error",
        title: "Gagal memproses pembayaran",
        subtitle: err instanceof Error ? err.message : "Terjadi kesalahan.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative">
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

      {/* Grid POS: Katalog Varian (kiri) + Keranjang Pembayaran (kanan) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Kolom Kiri: Pencarian, Filter Kategori, dan Grid Produk */}
        <div className="xl:col-span-8 space-y-4">
          {/* Search bar */}
          <div className="relative">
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

          {/* Filter kategori berbentuk pill */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "Semua varian" },
                { id: "original", label: "Original" },
                { id: "spesial", label: "Spesial" },
              ] as const
            ).map((pill) => {
              const active = categoryFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setCategoryFilter(pill.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-rose-600 text-white shadow-2xs"
                      : darkMode
                      ? "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredProducts.map((product) => {
                const qty = quantities[product.id] || 0;
                const badge = getProductBadge(product.name);
                const code = `WM-${String(product.id).padStart(3, "0")}`;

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
                      {/* Area visual varian semangka dengan badge kategori */}
                      <div className="relative h-28 bg-gradient-to-br from-rose-100 via-rose-50 to-emerald-100 flex items-center justify-center">
                        <span
                          className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            badge.key === "original"
                              ? "bg-rose-600 text-white"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {badge.label}
                        </span>

                        {qty > 0 && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
                            {qty} cup
                          </span>
                        )}

                        <div className="w-12 h-12 rounded-2xl bg-white/90 text-rose-600 flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                          <CupSoda className="w-6 h-6" />
                        </div>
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
                        <p className="text-sm font-extrabold text-rose-600">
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

        {/* Kolom Kanan: Panel Keranjang & Pembayaran */}
        <aside
          className={`xl:col-span-4 rounded-2xl border p-5 space-y-5 xl:sticky xl:top-20 ${
            darkMode
              ? "bg-slate-900 border-slate-800 text-slate-100"
              : "bg-white border-slate-200/90 text-slate-800 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm sm:text-base font-bold">Item Dipilih</h2>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600">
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
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {selectedItems.map((item) => (
                <div
                  key={item.product_id}
                  className="rounded-xl border border-slate-200/80 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate">{item.product_name}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatRupiah(item.unit_price)} × {item.quantity}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 shrink-0">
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
                      <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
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
              <span>Sub total</span>
              <span>{formatRupiah(subtotalAmount)}</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-bold">Total pembayaran</span>
              <span className="text-lg sm:text-xl font-extrabold text-rose-600">
                {formatRupiah(subtotalAmount)}
              </span>
            </div>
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
        </aside>
      </div>
    </div>
  );
}