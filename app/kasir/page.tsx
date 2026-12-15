"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Clock, Loader2, LogOut, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Product } from "@/lib/types";
import SaleForm from "@/components/forms/SaleForm";

// Memformat waktu saat ini ke zona waktu WIB (Asia/Jakarta)
function formatWibClock(date: Date): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date) + " WIB"
  );
}

export default function KasirPage() {
  const router = useRouter();

  // State tema gelap/terang
  const [darkMode, setDarkMode] = useState(false);

  // State sesi kasir dan jam digital WIB (diisi di useEffect agar aman dari prerender Next.js 16)
  const [userId, setUserId] = useState<string | null>(null);
  const [clockText, setClockText] = useState<string>("");

  // State daftar varian produk dan status loading
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Memperbarui jam WIB saat komponen ter-mount dan setiap detik setelahnya
  useEffect(() => {
    const updateClock = () => setClockText(formatWibClock(new Date()));
    updateClock();

    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Mengambil daftar varian produk dari Supabase
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("id", { ascending: true });

      if (!error && data) {
        setProducts(data as Product[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Memuat ID pengguna kasir dari sessionStorage dan mengambil katalog awal
  useEffect(() => {
    const cachedId = sessionStorage.getItem("userId");
    if (cachedId) setUserId(cachedId);
    loadProducts();
  }, [loadProducts]);

  // Menyinkronkan perubahan varian produk secara otomatis (Realtime + saat tab aktif kembali)
  useEffect(() => {
    const channel = supabase
      .channel("kasir-products-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          loadProducts();
        }
      )
      .subscribe();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadProducts();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      supabase.removeChannel(channel);
    };
  }, [loadProducts]);

  // Menghapus data sesi lokal dan kembali ke halaman awal
  const handleLogout = () => {
    sessionStorage.removeItem("userRole");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userId");
    router.push("/");
    router.refresh();
  };

  return (
    <div
      className={`min-h-screen flex ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50/90 text-slate-800"
      }`}
    >
      {/* Area konten utama */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar judul halaman, jam WIB, dan tombol keluar */}
        <header
          className={`sticky top-0 z-20 border-b backdrop-blur-xs ${
            darkMode
              ? "bg-slate-900/95 border-slate-800"
              : "bg-white/95 border-slate-200/80"
          }`}
        >
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate">
                Kasir
              </h1>
              <p className="text-[11px] text-slate-500 truncate">Es WatMel — Booth Kasir</p>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={loadProducts}
                disabled={loading}
                title="Muat ulang katalog"
                className={`p-2 rounded-xl border transition cursor-pointer ${
                  darkMode
                    ? "border-slate-700 hover:bg-slate-800"
                    : "border-slate-200/80 hover:bg-slate-50"
                }`}
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    darkMode ? "text-slate-300" : "text-slate-600"
                  } ${loading ? "animate-spin" : ""}`}
                />
              </button>

              <span className="p-2 rounded-xl text-slate-500 hidden sm:inline-flex">
                <Bell className="w-4 h-4" />
              </span>

              <div
                className={`hidden md:flex flex-col items-end text-right border-l pl-4 ${
                  darkMode ? "border-slate-800" : "border-slate-200/80"
                }`}
              >
                <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Waktu
                </span>
                <span className="text-xs font-bold tabular-nums">{clockText}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Keluar dari sesi kasir"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  darkMode
                    ? "border-rose-900/70 bg-rose-950/40 text-rose-300 hover:bg-rose-950/70"
                    : "border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100/80"
                }`}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* Konten utama kasir */}
        <main className="flex-1 p-4 sm:p-6">
          {loading && products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-rose-600" />
              <p className="text-xs sm:text-sm text-slate-500">Memuat katalog Es WatMel...</p>
            </div>
          ) : (
            <SaleForm
              products={products}
              userId={userId}
              onSuccess={loadProducts}
              darkMode={darkMode}
            />
          )}
        </main>
      </div>
    </div>
  );
}