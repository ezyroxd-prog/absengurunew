import React from "react";
import { Search, Calendar, FileText } from "lucide-react";

interface FilterState {
  type: "daily" | "monthly" | "score";
  format: "pdf" | "excel" | "csv";
  date: string;
  month: string;
  year: string;
  division: string;
}

interface ReportFilterPanelProps {
  filters: FilterState;
  onChange: (key: keyof FilterState, val: any) => void;
  onRefresh: () => void;
  loading: boolean;
}

export default function ReportFilterPanel({ filters, onChange, onRefresh, loading }: ReportFilterPanelProps) {
  const years = ["2024", "2025", "2026"];

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-5">
      <div className="flex items-center gap-2 pb-3.5 border-b border-slate-50">
        <FileText className="w-5 h-5 text-gold-accent" />
        <h3 className="text-xs font-black text-primary-navy uppercase tracking-wider">Parameter Laporan</h3>
      </div>

      {/* 1. Report Type */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipe Laporan</label>
        <select
          value={filters.type}
          onChange={(e) => onChange("type", e.target.value)}
          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
        >
          <option value="daily">Absensi Harian</option>
          <option value="monthly">Rekap Absensi Bulanan</option>
          <option value="score">Skor Kehadiran Guru</option>
        </select>
      </div>

      {/* 2. Format */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Format Ekspor</label>
        <select
          value={filters.format}
          onChange={(e) => onChange("format", e.target.value)}
          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
        >
          <option value="pdf">PDF Laporan Resmi</option>
          <option value="excel">Excel Rekap Absensi</option>
          <option value="csv">CSV Data Mentah</option>
        </select>
      </div>

      {/* 3. Conditional Date Filters */}
      {filters.type === "daily" ? (
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pilih Tanggal</label>
          <div className="relative">
            <input
              type="date"
              value={filters.date}
              onChange={(e) => onChange("date", e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Bulan</label>
            <select
              value={filters.month}
              onChange={(e) => onChange("month", e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
            >
              <option value="01">Januari</option>
              <option value="02">Februari</option>
              <option value="03">Maret</option>
              <option value="04">April</option>
              <option value="05">Mei</option>
              <option value="06">Juni</option>
              <option value="07">Juli</option>
              <option value="08">Agustus</option>
              <option value="09">September</option>
              <option value="10">Oktober</option>
              <option value="11">November</option>
              <option value="12">Desember</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tahun</label>
            <select
              value={filters.year}
              onChange={(e) => onChange("year", e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
            >
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
      )}

      {/* 4. Division Selection */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Unit / Divisi</label>
        <select
          value={filters.division}
          onChange={(e) => onChange("division", e.target.value)}
          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy"
        >
          <option value="all">Semua Unit</option>
          <option value="tk">TK Sekolah Alam</option>
          <option value="sd">SD Sekolah Alam</option>
          <option value="smp">SMP Sekolah Alam</option>
          <option value="sma">SMA Sekolah Alam</option>
        </select>
      </div>

      {/* 5. Update Action Button */}
      <button
        type="button"
        disabled={loading}
        onClick={onRefresh}
        className="w-full py-2.5 px-4 bg-primary-navy hover:bg-primary-navy/90 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1.5"
      >
        <Search className="w-3.5 h-3.5 text-gold-accent" />
        <span>Update Preview</span>
      </button>
    </div>
  );
}
