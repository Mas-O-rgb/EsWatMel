import * as XLSX from "xlsx";
import { buildTrendData } from "@/lib/formatters";
import { RecapPeriod, RecapRow } from "@/lib/types";
import { RecapTableMode } from "@/components/dashboard/RecapTable";

interface ExportRecapExcelParams {
  rows: RecapRow[];
  mode: RecapTableMode;
  rangeStart?: string;
  rangeEnd?: string;
}

export function exportRecapToExcel({
  rows,
  mode,
  rangeStart,
  rangeEnd,
}: ExportRecapExcelParams) {
  const trendPeriod: RecapPeriod = mode === "range" ? "daily" : mode;
  const trendBuilt = buildTrendData(rows, trendPeriod);

  const deltaMap = new Map<string, number>();
  const labelMap = new Map<string, string>();
  for (const item of trendBuilt) {
    deltaMap.set(item.periode, item.deltaLaba);
    labelMap.set(item.periode, item.label);
  }

  let totalTx = 0;
  let totalIncome = 0;
  let totalBahan = 0;
  let totalPerlengkapan = 0;
  let totalKeluar = 0;
  let totalBersih = 0;

  const dataRows = rows.map((row, index) => {
    const tx = Number(row.jumlah_transaksi) || 0;
    const income = Number(row.pemasukan) || 0;
    const bahan = Number(row.pengeluaran_bahan_harian) || 0;
    const perlengkapan = Number(row.pengeluaran_perlengkapan) || 0;
    const keluar = Number(row.total_pengeluaran) || 0;
    const bersih = Number(row.selisih_bersih) || 0;
    const delta = mode === "range" ? null : (deltaMap.get(row.periode) ?? 0);

    totalTx += tx;
    totalIncome += income;
    totalBahan += bahan;
    totalPerlengkapan += perlengkapan;
    totalKeluar += keluar;
    totalBersih += bersih;

    return {
      No: index + 1,
      Periode: labelMap.get(row.periode) || row.periode,
      Transaksi: tx,
      Pemasukan: income,
      "Bahan Harian": bahan,
      Perlengkapan: perlengkapan,
      "Total Keluar": keluar,
      "Laba Kotor": bersih,
      Tren: delta === null ? "-" : delta,
    };
  });

  dataRows.push({
    No: "" as unknown as number,
    Periode: `Total (${rows.length})`,
    Transaksi: totalTx,
    Pemasukan: totalIncome,
    "Bahan Harian": totalBahan,
    Perlengkapan: totalPerlengkapan,
    "Total Keluar": totalKeluar,
    "Laba Kotor": totalBersih,
    Tren: "-",
  });

  const worksheet = XLSX.utils.json_to_sheet(dataRows);

  // Atur lebar kolom agar tidak terpotong di Excel
  worksheet["!cols"] = [
    { wch: 6 },
    { wch: 18 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();
  const sheetName =
    mode === "daily"
      ? "Rekap Harian"
      : mode === "weekly"
      ? "Rekap Mingguan"
      : mode === "monthly"
      ? "Rekap Bulanan"
      : "Rekap Range";

  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const rangeSuffix =
    mode === "range" && (rangeStart || rangeEnd)
      ? `_${rangeStart || "awal"}_${rangeEnd || "akhir"}`
      : "";
  const todayKey = new Date().toISOString().slice(0, 10);
  const filename = `rekap-keuangan-es-watmel_${mode}${rangeSuffix}_${todayKey}.xlsx`;

  XLSX.writeFile(workbook, filename);
}