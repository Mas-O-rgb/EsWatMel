"use client";

import React, { useState } from "react";
import { CupSoda, Loader2, Plus } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { formatRupiah } from "@/lib/formatters";
import { Product } from "@/lib/types";

interface ProductManagerProps {
  products: Product[];
  onRefresh: () => Promise<void> | void;
}

export default function ProductManager({ products, onRefresh }: ProductManagerProps) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Menambah varian Es WatMel baru ke tabel public.products
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const numericPrice = parseFloat(price);
    if (!name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setErrorMsg("Isi nama varian dan harga yang valid.");
      return;
    }

    setSaving(true);
    setErrorMsg("");

    const { error } = await supabase.from("products").insert({
      name: name.trim(),
      price: numericPrice,
      is_active: true,
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setName("");
      setPrice("");
      await onRefresh();
    }

    setSaving(false);
  };

  // Mengaktifkan atau menonaktifkan varian Es WatMel
  const toggleProductStatus = async (product: Product) => {
    setUpdatingId(product.id);
    await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id);
    await onRefresh();
    setUpdatingId(null);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
          <CupSoda className="w-5 h-5" />
        </span>
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800">
            Pengaturan Varian Es WatMel
          </h3>
          <p className="text-xs text-slate-500">
            Varian aktif akan langsung tampil di halaman kasir.
          </p>
        </div>
      </div>

      {/* Form tambah varian baru */}
      <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama varian (misal: Es WatMel Original)"
          className="sm:col-span-6 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
        />
        <input
          type="number"
          min="0"
          step="500"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Harga (Rp)"
          className="sm:col-span-3 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
        />
        <button
          type="submit"
          disabled={saving}
          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 transition disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>Tambah Varian</span>
        </button>
      </form>

      {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

      {/* Daftar varian Es WatMel */}
      <div className="divide-y divide-slate-100">
        {products.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            Belum ada varian Es WatMel terdaftar.
          </p>
        ) : (
          products.map((product) => (
            <div
              key={product.id}
              className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-800 truncate">{product.name}</p>
                <p className="text-xs text-slate-500">{formatRupiah(Number(product.price))}</p>
              </div>

              <button
                type="button"
                disabled={updatingId === product.id}
                onClick={() => toggleProductStatus(product)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  product.is_active
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200"
                }`}
              >
                {updatingId === product.id
                  ? "Menyimpan..."
                  : product.is_active
                  ? "Aktif"
                  : "Nonaktif"}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}