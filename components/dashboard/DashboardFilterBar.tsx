"use client";

import React from "react";
import { Printer } from "lucide-react";
import type { KpiPeriod } from "@/components/dashboard/KpiCards";

export interface DashboardFilterBarProps {
  period: KpiPeriod;
  onPeriodChange: (period: KpiPeriod) => void;
  selectedDate: string;
  onSelectedDateChange: (date: string) => void;
  rangeStart: string;
  onRangeStartChange: (date: string) => void;
  rangeEnd: string;
  onRangeEndChange: (date: string) => void;
  todayWib: string;
  onPrint?: () => void;
}

const PERIOD_TABS: ReadonlyArray<{ id: KpiPeriod; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "daily", label: "Harian" },
  { id: "weekly", label: "Mingguan" },
  { id: "monthly", label: "Bulanan" },
  { id: "range", label: "Range" },
];

// Toolbar filter periode, tanggal WIB, dan aksi cetak terpisah dari KpiCards
export default function DashboardFilterBar({
  period,
  onPeriodChange,
  selectedDate,
  onSelectedDateChange,
  rangeStart,
  onRangeStartChange,
  rangeEnd,
  onRangeEndChange,
  todayWib,
  onPrint = () => window.print(),
}: DashboardFilterBarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 print:hidden">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
        <div className="inline-flex max-w-full overflow-x-auto rounded-lg bg-white border border-slate-200 p-0.5 shadow-2xs shrink-0">
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onPeriodChange(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer shrink-0 touch-manipulation ${
                period === tab.id
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {period === "range" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="Tanggal mulai"
              max={rangeEnd || todayWib || undefined}
              value={rangeStart}
              onChange={(e) => onRangeStartChange(e.target.value || todayWib)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 cursor-pointer"
            />
            <span className="text-xs text-slate-400">s/d</span>
            <input
              type="date"
              aria-label="Tanggal akhir"
              min={rangeStart || undefined}
              max={todayWib || undefined}
              value={rangeEnd}
              onChange={(e) => onRangeEndChange(e.target.value || todayWib)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 cursor-pointer"
            />
          </div>
        ) : period !== "all" ? (
          <input
            type="date"
            aria-label="Filter berdasarkan tanggal"
            max={todayWib || undefined}
            value={selectedDate}
            onChange={(e) => onSelectedDateChange(e.target.value || todayWib)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 cursor-pointer"
          />
        ) : null}

        {period !== "all" &&
          period !== "range" &&
          todayWib &&
          selectedDate &&
          selectedDate !== todayWib && (
            <button
              type="button"
              onClick={() => onSelectedDateChange(todayWib)}
              className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer shrink-0 touch-manipulation"
            >
              Hari ini
            </button>
          )}
      </div>

      <button
        type="button"
        onClick={onPrint}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs shrink-0 self-start sm:self-auto touch-manipulation"
      >
        <Printer className="w-3.5 h-3.5" />
        <span>Cetak Laporan</span>
      </button>
    </div>
  );
}