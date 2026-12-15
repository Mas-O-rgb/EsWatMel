"use client";

import React from "react";
import {
  CupSoda,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Store,
  Table2,
  X,
} from "lucide-react";

export type AdminSection = "overview" | "recap" | "products" | "ledger";

interface AdminSidebarProps {
  // Bagian aktif yang sedang dilihat admin
  activeSection: AdminSection;
  // Mengubah bagian aktif saat menu diklik
  onSelectSection: (section: AdminSection) => void;
  // Nama admin yang sedang login
  adminName: string;
  // Status buka/tutup drawer sidebar di layar kecil (mobile/tablet)
  mobileOpen: boolean;
  onCloseMobile: () => void;
  // Navigasi ke mode kasir & keluar sesi
  onGoToKasir: () => void;
  onLogout: () => void;
}

const MENU_ITEMS: {
  id: AdminSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "overview",
    label: "Ringkasan & Grafik",
    description: "KPI & grafik arus kas",
    icon: LayoutDashboard,
  },
  {
    id: "recap",
    label: "Tabel Rekap",
    description: "Harian, mingguan, bulanan",
    icon: Table2,
  },
  {
    id: "products",
    label: "Varian Es WatMel",
    description: "Atur menu & harga",
    icon: CupSoda,
  },
  {
    id: "ledger",
    label: "Catatan Harian",
    description: "Pengeluaran & stok cup",
    icon: ReceiptText,
  },
];

export default function AdminSidebar({
  activeSection,
  onSelectSection,
  adminName,
  mobileOpen,
  onCloseMobile,
  onGoToKasir,
  onLogout,
}: AdminSidebarProps) {
  // Isi sidebar dipakai bersama untuk tampilan desktop (fixed/sticky) dan mobile (drawer)
  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/90">
      <div className="p-5 space-y-6">
        {/* Header brand di dalam sidebar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <CupSoda className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 truncate">Es WatMel</p>
              <p className="text-[11px] font-medium text-rose-600 truncate">Admin Panel</p>
            </div>
          </div>

          {/* Tombol tutup hanya muncul di drawer mobile */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Info akun admin aktif */}
        <div className="rounded-xl bg-rose-50/70 border border-rose-100 px-3.5 py-2.5">
          <p className="text-[11px] text-slate-500">Masuk sebagai</p>
          <p className="text-xs font-bold text-slate-800 truncate">{adminName}</p>
        </div>

        {/* Daftar menu navigasi admin */}
        <nav aria-label="Menu Sidebar Admin" className="space-y-1.5">
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Navigasi
          </p>

          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                  isActive
                    ? "bg-rose-600 text-white shadow-2xs"
                    : "text-slate-700 hover:bg-slate-100/80"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isActive ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold truncate">{item.label}</p>
                  <p
                    className={`text-[11px] truncate ${
                      isActive ? "text-rose-100" : "text-slate-500"
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Aksi bawah sidebar: Mode Kasir & Keluar */}
      <div className="p-4 border-t border-slate-100 space-y-2">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onGoToKasir();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100/70 transition cursor-pointer"
        >
          <Store className="w-4 h-4" />
          <span>Buka Mode Kasir</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar tetap/sticky di sisi kiri pada layar desktop (lg ke atas) */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Drawer overlay pada layar kecil/HP saat tombol hamburger ditekan */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-72 max-w-[82vw] h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}