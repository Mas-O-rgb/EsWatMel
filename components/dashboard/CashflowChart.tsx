"use client";

import React, { useMemo, useState } from "react";
import { formatPeriodLabel, formatRupiah } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";

interface CashflowChartProps {
  rows: RecapRow[];
  period: RecapPeriod;
}

export default function CashflowChart({ rows, period }: CashflowChartProps) {
  // Menyimpan kunci periode yang disentuh/diklik pengguna untuk detail bar
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Ambil maksimal 14 periode terakhir dan hitung nilai puncak untuk skala batang
  const { points, maxVal } = useMemo(() => {
    const ordered = [...rows]
      .sort((a, b) => a.periode.localeCompare(b.periode))
      .slice(-14);

    let peak = 0;
    const mapped = ordered.map((r) => {
      const inc = Number(r.pemasukan) || 0;
      const exp = Number(r.total_pengeluaran) || 0;
      peak = Math.max(peak, inc, exp);
      const fullLabel = formatPeriodLabel(r.periode, period);
      const shortLabel = fullLabel.replace(/,\s*\d{4}$/, "");
      return {
        key: r.periode,
        label: shortLabel,
        fullLabel,
        inc,
        exp,
      };
    });

    return {
      points: mapped,
      maxVal: peak > 0 ? peak : 100000,
    };
  }, [rows, period]);

  // Tentukan bar aktif: pilihan pengguna jika masih ada di data, atau bar paling akhir
  const activePoint = useMemo(() => {
    if (points.length === 0) return null;
    if (selectedKey) {
      const found = points.find((p) => p.key === selectedKey);
      if (found) return found;
    }
    return points[points.length - 1];
  }, [points, selectedKey]);

  const handleSelectPoint = (key: string) => {
    setSelectedKey((prev) => (prev === key ? null : key));
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2 h-full flex flex-col justify-between print:break-inside-avoid">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Perbandingan arus kas berdasarkan periode yang dipilih.
          </h3>
          <p className="text-[11px] text-slate-400 print:hidden">
            Sentuh batang di HP/tablet untuk melihat detail
          </p>
        </div>
      </div>

      {/* Bar detail aktif yang mudah dibaca di layar sentuh & cetak */}
      {activePoint && (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-800 truncate">{activePoint.fullLabel}</span>
          <div className="flex items-center gap-3 tabular-nums">
            <span className="font-semibold text-rose-600">
              Masuk: {formatRupiah(activePoint.inc)}
            </span>
            <span className="font-semibold text-emerald-700">
              Keluar: {formatRupiah(activePoint.exp)}
            </span>
          </div>
        </div>
      )}

      {/* Area batang arus kas: overflow-visible saat print agar batang tidak terpotong */}
      <div className="h-32 sm:h-36 flex items-end gap-1.5 pt-2 border-b border-slate-100 pb-1 overflow-x-auto print:overflow-visible">
        {points.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            Belum ada data arus kas.
          </div>
        ) : (
          points.map((pt) => {
            const incPct = Math.max(2, Math.round((pt.inc / maxVal) * 100));
            const expPct = Math.max(2, Math.round((pt.exp / maxVal) * 100));
            const isSelected = activePoint?.key === pt.key;

            return (
              <button
                key={pt.key}
                type="button"
                onClick={() => handleSelectPoint(pt.key)}
                title={`${pt.fullLabel}\nPemasukan: ${formatRupiah(pt.inc)}\nPengeluaran: ${formatRupiah(pt.exp)}`}
                className={`flex-1 min-w-6 h-full flex flex-col justify-end items-center gap-1 rounded-md px-0.5 transition cursor-pointer touch-manipulation ${
                  isSelected ? "bg-slate-100/90 ring-1 ring-slate-300" : "hover:bg-slate-50"
                }`}
              >
                <div className="w-full h-24 flex items-end justify-center gap-0.5">
                  <div
                    className="w-2 rounded-t-xs transition-all print:border print:border-rose-700"
                    style={{
                      height: `${incPct}%`,
                      backgroundColor: isSelected ? "#e11d48" : "#f43f5e",
                    }}
                  />
                  <div
                    className="w-2 rounded-t-xs transition-all print:border print:border-emerald-700"
                    style={{
                      height: `${expPct}%`,
                      backgroundColor: isSelected ? "#059669" : "#10b981",
                    }}
                  />
                </div>
                <span
                  className={`text-[10px] truncate w-full text-center tabular-nums ${
                    isSelected ? "font-bold text-slate-900" : "text-slate-400"
                  }`}
                >
                  {pt.label}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Legenda bawah dengan warna inline agar tetap muncul saat cetak */}
      <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-xs print:border print:border-rose-700"
            style={{ backgroundColor: "#f43f5e" }}
          />
          <span>Pemasukan</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-xs print:border print:border-emerald-700"
            style={{ backgroundColor: "#10b981" }}
          />
          <span>Pengeluaran</span>
        </span>
      </div>
    </div>
  );
}