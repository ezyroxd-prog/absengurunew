import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { generatePdf } from "../../../utils/exportPdf";

interface PdfReportPreviewProps {
  reportData: any;
  signerName: string;
  signerTitle: string;
  zoom: number; // retained for backwards compatibility but we can let browser handle zoom
}

export default function PdfReportPreview({ reportData, signerName, signerTitle }: PdfReportPreviewProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    async function createPreview() {
      setGenerating(true);
      try {
        const doc = await generatePdf(reportData, signerName, signerTitle);
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);

        if (active) {
          setPdfUrl(prevUrl => {
            if (prevUrl) {
              URL.revokeObjectURL(prevUrl);
            }
            return url;
          });
        }
      } catch (err) {
        console.error("Gagal membuat pratinjau PDF:", err);
      } finally {
        if (active) {
          setGenerating(false);
        }
      }
    }

    createPreview();

    return () => {
      active = false;
    };
  }, [reportData, signerName, signerTitle]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  if (generating) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3 min-h-[50vh] bg-white rounded-2xl">
        <Loader2 className="w-8 h-8 animate-spin text-primary-navy" />
        <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Menyiapkan Pratinjau PDF Resmi...</span>
      </div>
    );
  }

  if (!pdfUrl) {
    return (
      <div className="p-8 text-center text-red-500 font-semibold bg-white rounded-2xl border border-red-100">
        Gagal memuat pratinjau dokumen. Silakan periksa kembali data laporan.
      </div>
    );
  }

  return (
    <div className="w-full h-[65vh] rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100 p-1 flex items-stretch">
      <iframe
        src={`${pdfUrl}#toolbar=0&navpanes=0`}
        className="w-full h-full border-none rounded-xl bg-white"
        title="Pratinjau Laporan PDF"
      />
    </div>
  );
}
