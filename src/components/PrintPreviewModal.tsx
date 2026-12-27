import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, X } from 'lucide-react';
import {
  downloadExcelDocument,
  downloadPrintableHtml,
  downloadWordDocument,
  printHtmlDocument,
} from '../utils/printDocument';

interface PrintPreviewModalProps {
  title: string;
  subtitle?: string;
  printHtml: string;
  downloadHtml: string;
  wordHtml?: string;
  excelHtml?: string;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  onClose: () => void;
  children: React.ReactNode;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  title,
  subtitle,
  printHtml,
  downloadHtml,
  wordHtml,
  excelHtml,
  filename,
  orientation = 'landscape',
  onClose,
  children,
}) => {
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  const handlePrintNow = () => {
    const ok = printHtmlDocument(printHtml);
    if (ok) {
      setPrintFeedback(
        'Dialog cetak sudah dikirim ke browser. Jika dialog tidak muncul karena pembatasan pratinjau, gunakan tombol Word, Excel, atau HTML.',
      );
    } else {
      setPrintFeedback(
        'Browser membatasi cetak langsung di jendela ini. Silakan unduh file Word (.doc), Excel (.xls), atau Siap Cetak (.html).',
      );
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml(downloadHtml, filename);
    setPrintFeedback(
      'File siap cetak (.html) telah diunduh. Buka file tersebut lalu tekan Ctrl+P (Cmd+P) untuk mencetak atau menyimpan sebagai PDF.',
    );
  };

  const handleDownloadWord = () => {
    if (!wordHtml) return;
    downloadWordDocument(wordHtml, filename);
    setPrintFeedback(
      'File Microsoft Word (.doc) telah diunduh dan siap dibuka atau dicetak di MS Word.',
    );
  };

  const handleDownloadExcel = () => {
    if (!excelHtml) return;
    downloadExcelDocument(excelHtml, filename);
    setPrintFeedback(
      'File Microsoft Excel (.xls) telah diunduh dan siap dibuka atau diolah di MS Excel.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex flex-col p-3 sm:p-6 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-6xl mx-auto flex flex-col max-h-full overflow-hidden shadow-xl">
        {/* Top bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate">
              {title}
            </h2>
            {subtitle && <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {wordHtml && (
              <button
                type="button"
                onClick={handleDownloadWord}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Word (.doc)
              </button>
            )}
            {excelHtml && (
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel (.xls)
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              HTML
            </button>
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau cetak"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printFeedback && (
          <div className="px-4 sm:px-6 py-2.5 bg-blue-50 border-b border-blue-100 text-[11px] text-blue-900 flex items-center justify-between gap-3 shrink-0">
            <span>{printFeedback}</span>
            <button
              type="button"
              onClick={() => setPrintFeedback(null)}
              className="text-blue-700 hover:text-blue-900 shrink-0"
              aria-label="Tutup pesan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Paper preview area */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-8">
          <div
            className={`mx-auto bg-white border border-slate-200 shadow-sm rounded-sm p-6 sm:p-8 ${
              orientation === 'landscape' ? 'max-w-[1040px]' : 'max-w-[740px]'
            }`}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
