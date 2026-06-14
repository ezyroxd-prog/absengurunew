import React, { useState, useRef, useEffect } from "react";
import { Download, ChevronDown, FileText, FileSpreadsheet, FileCode } from "lucide-react";

interface ReportExportActionsProps {
  onSelectFormat: (format: "pdf" | "excel" | "csv") => void;
}

export default function ReportExportActions({ onSelectFormat }: ReportExportActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSelect = (format: "pdf" | "excel" | "csv") => {
    onSelectFormat(format);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="py-2.5 px-4 bg-primary-navy hover:bg-opacity-95 text-white text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer uppercase tracking-wider active:scale-95 border border-white/5"
      >
        <Download className="w-4 h-4 text-gold-accent" />
        <span>Ekspor Laporan</span>
        <ChevronDown className={`w-3.5 h-3.5 text-white/70 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-100 shadow-2xl z-50 overflow-hidden py-1.5 animate-fade-in origin-top-right transform scale-100">
          <div className="px-3 py-2 border-b border-slate-50">
            <span className="block text-[8px] uppercase tracking-widest text-slate-400 font-extrabold">Format Ekspor</span>
          </div>
          
          <button
            type="button"
            onClick={() => handleSelect("pdf")}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50 font-bold transition-all"
          >
            <FileText className="w-4 h-4 text-rose-500" />
            <div className="flex flex-col">
              <span className="text-slate-800 font-black">Laporan Resmi (PDF)</span>
              <span className="text-[9px] text-slate-450 font-medium">Cocok untuk cetak fisik & arsip</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelect("excel")}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50 font-bold transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-green-600" />
            <div className="flex flex-col">
              <span className="text-slate-800 font-black">Rekap Spreadsheet (Excel)</span>
              <span className="text-[9px] text-slate-450 font-medium">Colasi multi-sheet per unit</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelect("csv")}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50 font-bold transition-all"
          >
            <FileCode className="w-4 h-4 text-amber-500" />
            <div className="flex flex-col">
              <span className="text-slate-800 font-black">Data Mentah (CSV)</span>
              <span className="text-[9px] text-slate-450 font-medium">Data tabular terpisah koma</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
