"use client";

import React, { useState } from "react";
import {
  ChevronsLeft,
  ChevronsRight,
  CupSoda,
  History,
  LogOut,
  Menu,
  Moon,
  Receipt,
  ShoppingCart,
  Sun,
  X,
} from "lucide-react";

export type KasirTab = "pos" | "history" | "expenses";

interface KasirSidebarProps {
  activeTab: KasirTab;
  onSelectTab: (tab: KasirTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

const KASIR_MENU: {
  id: KasirTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "pos", label: "Kasir", icon: ShoppingCart },
  { id: "history", label: "Riwayat Transaksi", icon: History },
  { id: "expenses", label: "Pengeluaran", icon: Receipt },
];

export default function KasirSidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  onLogout,
  darkMode = false,
  onToggleDarkMode,
}: KasirSidebarProps) {
  // Status ciut/lebar sidebar di layar desktop
  const [collapsed, setCollapsed] = useState(false);

  const sidebarContent = (
    <div
      className={`flex h-full flex-col justify-between border-r transition-all duration-200 ${
        darkMode
          ? "bg-slate-900 border-slate-800 text-slate-100"
          : "bg-white border-slate-200/90 text-slate-800"
      }`}
    >
      <div>
        {/* Brand header di sisi kiri atas */}
        <div
          className={`h-16 px-4 flex items-center justify-between border-b ${
            darkMode ? "border-slate-800" : "border-slate-100"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <CupSoda className="w-5 h-5" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight truncate">Es WatMel</p>
                <p
                  className={`text-[11px] truncate ${
                    darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Sistem kasir
                </p>
              </div>
            )}
          </div>

          {/* Tombol collapse di desktop */}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Perlebar sidebar" : "Ciutkan sidebar"}
            className={`hidden lg:flex w-7 h-7 rounded-lg items-center justify-center transition cursor-pointer ${
              darkMode
                ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            }`}
          >
            {collapsed ? (
              <ChevronsRight className="w-4 h-4" />
            ) : (
              <ChevronsLeft className="w-4 h-4" />
            )}
          </button>

          {/* Tombol tutup di mobile drawer */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Menu utama kasir */}
        <nav aria-label="Menu Kasir" className="p-3 space-y-1">
          {KASIR_MENU.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  collapsed ? "justify-center px-2" : "gap-3 px-3"
                } py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-rose-50 text-rose-600 border border-rose-200/80"
                    : darkMode
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-slate-100/80"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-rose-600" : darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bagian bawah: Mode Tampilan & Keluar */}
      <div
        className={`p-3 border-t space-y-1 ${
          darkMode ? "border-slate-800" : "border-slate-100"
        }`}
      >
        {onToggleDarkMode && (
          <button
            type="button"
            onClick={onToggleDarkMode}
            className={`w-full flex items-center ${
              collapsed ? "justify-center px-2" : "justify-between px-3"
            } py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
              darkMode
                ? "text-slate-300 hover:bg-slate-800"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-slate-500 shrink-0" />
              )}
              {!collapsed && <span>Mode Tampilan</span>}
            </span>
            {!collapsed && (
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  darkMode ? "bg-amber-400" : "bg-slate-800"
                }`}
              />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className={`w-full flex items-center ${
            collapsed ? "justify-center px-2" : "gap-2.5 px-3"
          } py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-20" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}