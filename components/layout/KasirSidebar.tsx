"use client";

import React from "react";
import {
  CupSoda,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  X,
} from "lucide-react";

export type KasirSection = "pos" | "expenses";

interface KasirSidebarProps {
  activeSection: KasirSection;
  onSelectSection: (section: KasirSection) => void;
  kasirName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onGoToAdmin: () => void;
  onLogout: () => void;
}

export default function KasirSidebar({
  activeSection,
  onSelectSection,
  kasirName,
  mobileOpen,
  onCloseMobile,
  onGoToAdmin,
  onLogout,
}: KasirSidebarProps) {
  // Menu navigasi utama di halaman kasir
  const navItems: {
    id: KasirSection;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "pos",
      label: "POS Kasir",
      desc: "Transaksi & keranjang",
      icon: CupSoda,
    },
    {
      id: "expenses",
      label: "Pengeluaran Harian",
      desc: "Bahan & perlengkapan",
      icon: ReceiptText,
    },
  ];

  const sidebarContent = (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200/90 flex flex-col justify-between h-full">
      <div className="p-4 space-y-5">
        {/* Identitas brand & tombol tutup di layar kecil */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 truncate">Es WatMel</p>
            <p className="text-[11px] text-slate-500 truncate">Kasir • {kasirName}</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup sidebar kasir"
            className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Daftar menu */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                  active
                    ? "bg-rose-50 text-rose-700 border border-rose-200/80"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{item.label}</p>
                  <p className="text-[10px] text-slate-400 truncate">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Aksi bawah: Dashboard Admin & Keluar */}
      <div className="p-4 border-t border-slate-100 space-y-2">
        <button
          type="button"
          onClick={onGoToAdmin}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs font-semibold transition cursor-pointer"
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          <span>Dashboard Admin</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/60 hover:bg-rose-100/70 text-rose-700 px-3 py-2 text-xs font-semibold transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Sidebar desktop */}
      <div className="hidden lg:block sticky top-0 h-screen">{sidebarContent}</div>

      {/* Drawer mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}