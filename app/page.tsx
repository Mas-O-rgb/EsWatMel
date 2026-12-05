"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CupSoda,
  Loader2,
  Receipt,
  Shield,
  UserCheck,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Profile } from "@/lib/types";

const PORTAL_HIGHLIGHTS = [
  {
    id: "income-expense",
    label: "Rekap Pemasukan & Pengeluaran",
    icon: BarChart3,
  },
  {
    id: "daily-supplies",
    label: "Pantau Bahan Harian & Perlengkapan",
    icon: Receipt,
  },
  {
    id: "variants",
    label: "Kelola Varian Es WatMel & Kasir",
    icon: CupSoda,
  },
];

export default function LoginPage() {
  const router = useRouter();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  // Memuat daftar akun Admin & Kasir dari tabel public.profiles
  useEffect(() => {
    let isMounted = true;

    async function fetchProfiles() {
      setLoading(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, email, role, dashboard_label")
        .order("created_at", { ascending: true });

      if (!isMounted) return;

      if (error) {
        console.error("Gagal memuat daftar akun:", error.message);
      } else if (data) {
        setProfiles(data as Profile[]);
      }

      setLoading(false);
    }

    fetchProfiles();

    return () => {
      isMounted = false;
    };
  }, []);

  // Masuk langsung ke dashboard sesuai peran akun yang diklik (tanpa password)
  const handleDirectEnter = (profile: Profile) => {
    if (selectingId) return;
    setSelectingId(profile.id);

    const normalizedRole = profile.role === "admin" ? "admin" : "kasir";
    const displayName = profile.name || profile.email || "Pengguna";

    sessionStorage.setItem("userRole", normalizedRole);
    sessionStorage.setItem("userName", displayName);
    sessionStorage.setItem("userId", profile.id);

    router.push(normalizedRole === "admin" ? "/admin" : "/kasir");
    router.refresh();
  };

  const adminProfiles = profiles.filter((p) => p.role === "admin" && p.name);
  const kasirProfiles = profiles.filter((p) => p.role === "kasir" && p.name);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 via-white to-emerald-50/70 text-slate-800 flex flex-col justify-between relative overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-rose-200/50 blur-3xl" />
        <div className="absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-emerald-200/50 blur-3xl" />
      </div>

      <div className="flex-1 w-full flex items-center justify-center px-5 sm:px-8 lg:px-12 py-8 relative z-10">
        <main className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Kolom kiri: identitas Es WatMel */}
          <section className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6 px-2">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-rose-100/80 border border-rose-200 text-rose-700 text-xs font-semibold">
              <CupSoda className="w-4 h-4" />
              <span>Sistem Monitoring Es WatMel</span>
            </div>

            <div className="space-y-3 max-w-md">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                Dashboard Penjualan
                <span className="block text-rose-600 font-extrabold mt-0.5">
                  Es WatMel
                </span>
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pantau pemasukan harian, mingguan, dan bulanan serta rincian pengeluaran bahan harian dan perlengkapan secara cepat dan rapi.
              </p>
            </div>

            <div className="flex flex-col items-center lg:items-start gap-2.5 w-full">
              {PORTAL_HIGHLIGHTS.map((item) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-3 bg-white/90 backdrop-blur-xs px-3.5 py-2 rounded-full shadow-2xs border border-slate-200/80"
                  >
                    <span className="w-7 h-7 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <IconComponent size={15} />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-700 pr-1">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kolom kanan: pilih akun langsung masuk */}
          <section className="lg:col-span-7 bg-white/95 backdrop-blur-xs rounded-[28px] shadow-[0_18px_45px_rgba(15,23,42,0.07)] border border-slate-100 p-6 sm:p-8 lg:p-9">
            <div className="text-center mb-7">
              <div className="flex items-center justify-center gap-3 mb-2">
                <span className="h-px w-16 sm:w-24 bg-gradient-to-r from-transparent to-rose-300" />
                <Users size={22} className="text-rose-600" />
                <span className="h-px w-16 sm:w-24 bg-gradient-to-l from-transparent to-rose-300" />
              </div>
              <h2 className="text-2xl sm:text-[26px] font-bold text-slate-800 tracking-tight">
                Pilih Akun Anda
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Klik akun Admin atau Kasir untuk langsung membuka dashboard (mode uji coba tanpa password).
              </p>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 space-y-3">
                <Loader2 size={32} className="animate-spin text-rose-600" />
                <p className="text-xs sm:text-sm text-slate-500">Memuat daftar akun...</p>
              </div>
            ) : profiles.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70">
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada akun terdaftar di tabel profiles
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Tambahkan baris ke tabel <code className="font-mono">public.profiles</code> dengan role <code className="font-mono">admin</code> atau <code className="font-mono">kasir</code>.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {adminProfiles.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Akun Admin
                    </p>
                    {adminProfiles.map((admin) => {
                      const isOpening = selectingId === admin.id;
                      return (
                        <button
                          key={admin.id}
                          type="button"
                          disabled={Boolean(selectingId)}
                          onClick={() => handleDirectEnter(admin)}
                          className="group w-full bg-rose-50/80 border-[1.5px] border-rose-500 rounded-2xl px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:bg-rose-50 transition-all duration-200 disabled:opacity-60"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                              {isOpening ? (
                                <Loader2 size={20} className="animate-spin" />
                              ) : (
                                <UserCheck size={22} />
                              )}
                            </div>
                            <span className="h-9 w-px bg-rose-200 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm sm:text-base font-bold text-slate-800 truncate">
                                {admin.name}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {isOpening
                                  ? "Membuka dashboard..."
                                  : admin.dashboard_label || "Admin Dashboard"}
                              </div>
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0">
                            <Shield size={14} strokeWidth={2.5} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {kasirProfiles.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Akun Kasir
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                      {kasirProfiles.map((kasir) => {
                        const isOpening = selectingId === kasir.id;
                        return (
                          <button
                            key={kasir.id}
                            type="button"
                            disabled={Boolean(selectingId)}
                            onClick={() => handleDirectEnter(kasir)}
                            className="group bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-500 hover:bg-emerald-50/30 transition-all duration-200 disabled:opacity-60"
                          >
                            <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center mb-2.5 transition-colors">
                              {isOpening ? (
                                <Loader2 size={18} className="animate-spin" />
                              ) : (
                                <UserCheck size={20} />
                              )}
                            </div>
                            <span className="text-xs sm:text-sm font-bold text-slate-800 line-clamp-2 leading-snug">
                              {kasir.name}
                            </span>
                            <span className="text-[11px] text-slate-500 mt-0.5">
                              {isOpening
                                ? "Membuka..."
                                : kasir.dashboard_label || "Kasir Dashboard"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>

      <footer className="w-full max-w-6xl mx-auto px-6 pb-6 pt-2 relative z-10 text-center">
        <p className="text-xs text-slate-500">
          &copy; 2026 Es WatMel. Dashboard Monitoring Penjualan &amp; Pengeluaran.
        </p>
      </footer>
    </div>
  );
}