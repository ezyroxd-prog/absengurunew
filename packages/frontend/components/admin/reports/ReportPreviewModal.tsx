import React, { useState, useEffect } from "react";
import { 
  X, 
  ZoomIn, 
  ZoomOut, 
  Printer, 
  Download, 
  Loader2, 
  FileText,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Settings,
  ChevronDown
} from "lucide-react";
import ReportFilterPanel from "./ReportFilterPanel";
import PdfReportPreview from "./PdfReportPreview";
import ExcelReportPreview from "./ExcelReportPreview";
import CsvReportPreview from "./CsvReportPreview";
import ReportSummaryBox from "./ReportSummaryBox";
import { reportService } from "../../../services/reportService";
import { exportPdf } from "../../../utils/exportPdf";
import { exportExcel } from "../../../utils/exportExcel";
import { exportCsv, exportCsvPerDivision } from "../../../utils/exportCsv";

interface ReportPreviewModalProps {
  show: boolean;
  onClose: () => void;
  initialFormat?: "pdf" | "excel" | "csv";
}

interface FilterState {
  type: "daily" | "monthly" | "score";
  format: "pdf" | "excel" | "csv";
  date: string;
  month: string;
  year: string;
  division: string;
}

export default function ReportPreviewModal({ show, onClose, initialFormat = "pdf" }: ReportPreviewModalProps) {
  const now = new Date();
  
  // State for parameters
  const [filters, setFilters] = useState<FilterState>({
    type: "monthly",
    format: initialFormat,
    date: now.toISOString().split("T")[0],
    month: String(now.getMonth() + 1).padStart(2, "0"),
    year: String(now.getFullYear()),
    division: "all"
  });

  // Zoom control for PDF view
  const [zoom, setZoom] = useState<number>(0.85);

  // Signer configuration
  const [signerName, setSignerName] = useState<string>("Rizky Aftama, S.Pd.");
  const [signerTitle, setSignerTitle] = useState<string>("Kepala Sekolah");

  // API Data States
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Trigger loading when modal mounts
  useEffect(() => {
    if (show) {
      setFilters(prev => ({ ...prev, format: initialFormat }));
      fetchPreviewData();
    }
  }, [show, initialFormat]);

  const fetchPreviewData = async (currentFilters: FilterState = filters) => {
    setLoading(true);
    setError(null);
    try {
      const data = await reportService.getReportPreview(
        currentFilters.type,
        currentFilters.format,
        {
          date: currentFilters.type === "daily" ? currentFilters.date : undefined,
          month: currentFilters.type !== "daily" ? currentFilters.month : undefined,
          year: currentFilters.type !== "daily" ? currentFilters.year : undefined,
          division: currentFilters.division
        }
      );
      setReportData(data);
    } catch (err: any) {
      console.error("Gagal memuat pratinjau laporan:", err);
      setError(err?.message || "Terjadi kesalahan saat mengambil data laporan dari server.");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key: keyof FilterState, val: any) => {
    setFilters(prev => {
      const next = { ...prev, [key]: val };
      // Auto-switch types to make logical sense
      if (key === "type") {
        if (val === "score" && prev.format === "pdf") {
          // Keep as is or tweak
        }
      }
      return next;
    });
  };

  const handleRefresh = () => {
    fetchPreviewData();
  };

  const handleDownload = async () => {
    if (!reportData) return;

    const meta = reportData.metadata;
    const isDaily = meta.report_type === "daily";
    const periodStr = isDaily ? meta.date : `${meta.month}_${meta.year}`;
    const filename = `Laporan_${meta.report_type}_${meta.division}_${periodStr}`;

    try {
      if (filters.format === "pdf") {
        await exportPdf(reportData, signerName, signerTitle, filename);
      } else if (filters.format === "excel") {
        exportExcel(reportData, filename);
      } else if (filters.format === "csv") {
        exportCsv(reportData, filename);
      }
    } catch (err: any) {
      console.error("Ekspor gagal:", err);
      alert(`Gagal mengekspor laporan: ${err.message}`);
    }
  };

  const handleExportCsvPerDiv = () => {
    if (!reportData) return;
    const meta = reportData.metadata;
    const isDaily = meta.report_type === "daily";
    const periodStr = isDaily ? meta.date : `${meta.month}_${meta.year}`;
    const baseFilename = `Laporan_Divisi_${meta.report_type}_${periodStr}`;
    exportCsvPerDivision(reportData, baseFilename);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in font-sans">
      <div className="bg-[#F8F9FA] rounded-3xl w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden transform scale-100 transition-all duration-300">
        
        {/* Sleek Top Header */}
        <div className="bg-primary-navy text-white px-6 py-4 flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center border border-white/15">
              <FileText className="w-5 h-5 text-gold-accent" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-extrabold tracking-tight">Pusat Ekspor & Pratinjau AbsenGuru</h2>
              <p className="text-[10px] text-slate-350 font-bold uppercase tracking-wider mt-0.5">Sekolah Alam Al-Karim</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {/* Zoom Controls for PDF */}
            {filters.format === "pdf" && (
              <div className="hidden sm:flex items-center bg-white/10 border border-white/10 rounded-xl px-2 py-1 gap-1">
                <button
                  onClick={() => setZoom(z => Math.max(0.5, z - 0.05))}
                  className="p-1 hover:bg-white/10 text-white/80 hover:text-white rounded transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-mono font-bold px-1.5">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom(z => Math.min(1.5, z + 0.05))}
                  className="p-1 hover:bg-white/10 text-white/80 hover:text-white rounded transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 text-white/85 hover:text-white rounded-full transition-all active:scale-95 border border-transparent hover:border-white/10"
              title="Tutup Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Main Content (Split Layout) */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          
          {/* LEFT SIDEBAR (Filters & Custom Signer) */}
          <div className="w-[320px] border-r border-slate-200 bg-white p-5 overflow-y-auto space-y-5 flex-shrink-0">
            
            <ReportFilterPanel
              filters={filters}
              onChange={handleFilterChange}
              onRefresh={handleRefresh}
              loading={loading}
            />

            {/* Signer Customizer Card */}
            <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3.5 border-b border-slate-50">
                <Settings className="w-4 h-4 text-gold-accent" />
                <h3 className="text-xs font-black text-primary-navy uppercase tracking-wider">Konfigurasi Tanda Tangan</h3>
              </div>
              
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">Nama Penandatangan</label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy font-sans"
                    placeholder="Nama Kepala Sekolah"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">Jabatan / Gelar</label>
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary-navy font-sans"
                    placeholder="Jabatan"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* RIGHT VIEWPORT (Report Preview Panel) */}
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/50 p-6 space-y-6">
            
            {/* Top Stat Summary deck */}
            {reportData && !loading && !error && (
              <ReportSummaryBox reportData={reportData} />
            )}

            {/* Canvas Area */}
            <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-inner flex flex-col justify-center relative">
              {loading ? (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex flex-col items-center justify-center gap-3 z-10">
                  <Loader2 className="w-8 h-8 animate-spin text-primary-navy" />
                  <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Memuat Pratinjau Laporan...</span>
                </div>
              ) : null}

              {error ? (
                <div className="p-8 text-center space-y-4 max-w-md mx-auto">
                  <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center text-red-500 border border-red-150 mx-auto">
                    <AlertTriangle className="w-7 h-7" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800">Gagal Mengambil Data Laporan</h3>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">{error}</p>
                  <button
                    onClick={() => fetchPreviewData()}
                    className="py-2 px-4 bg-primary-navy text-white text-xs font-bold rounded-xl shadow cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1.5 mx-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              ) : !reportData ? (
                <div className="text-center text-slate-400 italic py-12">
                  Pilih parameter laporan di sidebar dan klik "Update Preview"
                </div>
              ) : (
                <div className="flex-1 overflow-auto p-4 flex flex-col justify-start">
                  {filters.format === "pdf" && (
                    <PdfReportPreview
                      reportData={reportData}
                      signerName={signerName}
                      signerTitle={signerTitle}
                      zoom={zoom}
                    />
                  )}
                  {filters.format === "excel" && (
                    <ExcelReportPreview reportData={reportData} />
                  )}
                  {filters.format === "csv" && (
                    <CsvReportPreview reportData={reportData} />
                  )}
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Modal Bottom Footer / Export Trigger Panel */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex items-center justify-between flex-shrink-0">
          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            {reportData && !loading ? (
              <span>Jumlah Guru: <strong className="text-slate-600">{reportData.rows?.length || 0}</strong> | Tipe: <strong className="text-slate-600">{reportData.metadata?.report_type}</strong></span>
            ) : (
              <span>Menunggu input data...</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4.5 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 cursor-pointer transition-all"
            >
              Batal
            </button>

            {/* Split Export Dropdown for CSV per-unit option */}
            {filters.format === "csv" && reportData?.rows?.length > 0 ? (
              <div className="relative flex shadow-md rounded-xl">
                <button
                  onClick={handleDownload}
                  disabled={loading || !reportData}
                  className="py-2.5 px-4 bg-primary-navy hover:bg-opacity-95 text-gold-accent disabled:opacity-50 text-xs font-bold rounded-l-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer uppercase tracking-wider border-r border-white/10 active:scale-[0.98]"
                >
                  <Download className="w-4 h-4 text-gold-accent" />
                  <span>Download CSV Semua</span>
                </button>
                <button
                  onClick={handleExportCsvPerDiv}
                  disabled={loading || !reportData}
                  className="py-2.5 px-3 bg-primary-navy hover:bg-opacity-95 text-white disabled:opacity-50 text-xs font-bold rounded-r-xl flex items-center justify-center transition-all cursor-pointer active:scale-[0.98]"
                  title="Download CSV Terpisah Per Divisi (zip / batch)"
                >
                  <span className="text-[10px] font-black uppercase text-gold-accent">Per Divisi</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleDownload}
                disabled={loading || !reportData}
                className="py-2.5 px-5 bg-primary-navy hover:bg-opacity-95 text-white disabled:opacity-50 text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer uppercase tracking-wider active:scale-95"
              >
                <Download className="w-4 h-4 text-gold-accent" />
                <span>Download {filters.format.toUpperCase()}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
