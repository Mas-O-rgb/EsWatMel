"use client";

import React from "react";
import {
  CupSoda,
  LayoutGrid,
  LogOut,
  ReceiptText,
  Store,
  Table2,
  X,
} from "lucide-react";

export type AdminSection = "overview" | "recap" | "sales" | "products" | "expenses";

interface AdminSidebarProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  adminName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onGoToKasir: () => void;
  onLogout: () => void;
}

interface NavItem {
  id: AdminSection;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "overview",
    label: "Ringkasan & Grafik",
    subtitle: "KPI & grafik arus kas",
    icon: LayoutGrid,
  },
  {
    id: "recap",
    label: "Tabel Rekap",
    subtitle: "Harian, mingguan, bulanan",
    icon: Table2,
  },
  {
    id: "products",
    label: "Varian Es WatMel",
    subtitle: "Atur menu & harga",
    icon: CupSoda,
  },
  {
  id: "sales",
  label: "Rincian Penjualan",
  subtitle: "Catatan transaksi kasir",
  icon: ReceiptText, // import dari lucide-react
},
  {
    id: "expenses",
    label: "Rincian Pengeluaran",
    subtitle: "Catatan pengeluaran harian",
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
  const handleSelect = (item: NavItem) => {
    if (item.disabled) return;
    onSelectSection(item.id);
    onCloseMobile();
  };

  const renderContent = () => (
    <div className="flex flex-col justify-between h-full bg-white border-r border-slate-200/90 p-4 select-none">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <CupSoda className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 truncate">Es WatMel</p>
              <p className="text-[11px] font-medium text-rose-600 truncate">
                {adminName ? `Admin Panel · ${adminName}` : "Admin Panel"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup sidebar"
            className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isDisabled = Boolean(item.disabled);
              const isActive = !isDisabled && activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                  onClick={() => handleSelect(item)}
                  className={`w-full text-left rounded-xl px-3 py-2.5 border transition flex items-center gap-2.5 ${
                    isDisabled
                      ? "bg-slate-100/80 border-slate-200/70 text-slate-400 opacity-65 cursor-not-allowed"
                      : isActive
                      ? "bg-rose-600 border-rose-600 text-white shadow-2xs cursor-pointer"
                      : "bg-white border-transparent text-slate-700 hover:bg-slate-50 hover:border-slate-200 cursor-pointer"
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isDisabled
                        ? "bg-slate-200/80 text-slate-400"
                        : isActive
                        ? "bg-white/15 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold truncate ${
                        isDisabled
                          ? "text-slate-400"
                          : isActive
                          ? "text-white"
                          : "text-slate-800"
                      }`}
                    >
                      {item.label}
                    </p>
                    <p
                      className={`text-[11px] truncate ${
                        isDisabled
                          ? "text-slate-400/90"
                          : isActive
                          ? "text-rose-100"
                          : "text-slate-400"
                      }`}
                    >
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="space-y-2 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={onGoToKasir}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 px-3 py-2 text-xs font-bold text-emerald-700 transition cursor-pointer"
        >
          <Store className="w-3.5 h-3.5" />
          <span>Buka Mode Kasir</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-bold text-white transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderContent()}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-2xs"
            onClick={onCloseMobile}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{renderContent()}</div>
        </div>
      )}
    </>
  );
}