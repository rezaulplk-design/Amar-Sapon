import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Lock, Printer, X } from 'lucide-react';
import {
  downloadWatermarkedStudySheet,
  MANDATORY_WATERMARK_SUBTEXT,
  MANDATORY_WATERMARK_TEXT,
  PdfDocumentSpec,
  triggerWatermarkedPrint,
  WATERMARK_TILES,
} from '../utils/pdfExport';
import { BrandLogo } from './BrandLogo';

interface WatermarkedPdfModalProps {
  open: boolean;
  onClose: () => void;
  spec: PdfDocumentSpec | null;
  isLocked?: boolean;
  onUpgradeClick?: () => void;
}

export const WatermarkSvgOverlay: React.FC<{ className?: string }> = ({
  className = 'pdf-watermark-fixed pointer-events-none',
}) => (
  <div className={className} aria-hidden="true">
    <svg
      viewBox="0 0 800 1120"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      {WATERMARK_TILES.map(({ x, y }, idx) => (
        <g key={idx} transform={`translate(${x}, ${y}) rotate(-32)`}>
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fontFamily="'Noto Sans Bengali','Plus Jakarta Sans',sans-serif"
            fontSize="34"
            fontWeight="800"
            fill="#1e1b4b"
            fillOpacity="0.065"
          >
            {MANDATORY_WATERMARK_TEXT}
          </text>
          <text
            x="0"
            y="20"
            textAnchor="middle"
            fontFamily="'Plus Jakarta Sans',sans-serif"
            fontSize="11"
            fontWeight="700"
            letterSpacing="1.6"
            fill="#047857"
            fillOpacity="0.065"
          >
            AMAR SAPON
          </text>
        </g>
      ))}
    </svg>
  </div>
);

export const WatermarkedPdfModal: React.FC<WatermarkedPdfModalProps> = ({
  open,
  onClose,
  spec,
  isLocked = false,
  onUpgradeClick,
}) => {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('has-active-pdf-modal');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('has-active-pdf-modal');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !spec) return null;

  const modalNode = (
    <div className="pdf-print-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="print-sheet relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Screen-only Action Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <h4 className="truncate text-base font-bold text-slate-900 dark:text-white">
              PDF &amp; Print Study Sheet — {spec.title}
            </h4>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {MANDATORY_WATERMARK_TEXT} (Amar Sapon) Watermarked Edition · {spec.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && (
              <>
                <button
                  type="button"
                  onClick={() => downloadWatermarkedStudySheet(spec)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save HTML Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerWatermarkedPrint(spec.title)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-indigo-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save as PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF viewer"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Access Lock Guard inside Modal */}
        {isLocked ? (
          <div className="p-10 text-center">
            <Lock className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
            <h4 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
              Pro Study Sheet — Upgrade Required
            </h4>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Free accounts can print and download Chapters 1–2 as sample PDFs. Upgrade to Pro to export all chapters and full Q&amp;A sheets.
            </p>
            {onUpgradeClick && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUpgradeClick();
                }}
                className="mt-4 rounded-lg bg-indigo-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                Upgrade to Unlock PDFs
              </button>
            )}
          </div>
        ) : (
          /* Printable Sheet Surface with Diagonal Watermark & Repeating Running Header/Footer */
          <div className="print-sheet-scroller relative overflow-y-auto bg-white p-6 text-slate-900 sm:p-8">
            <WatermarkSvgOverlay className="pdf-watermark-fixed pointer-events-none absolute inset-0 z-0 overflow-hidden" />

            <table className="pdf-print-table relative z-10 w-full border-collapse">
              {/* Running Header repeated on every printed PDF page */}
              <thead>
                <tr>
                  <td className="border-b-2 border-indigo-900/25 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <BrandLogo className="h-10 w-10" />
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="brand-wordmark text-2xl font-extrabold">
                              {MANDATORY_WATERMARK_TEXT}
                            </span>
                            <span className="font-display text-sm font-bold text-indigo-900">
                              Amar Sapon
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                            {MANDATORY_WATERMARK_SUBTEXT}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold tracking-wide text-emerald-800">
                        {spec.documentTypeLabel}
                      </span>
                    </div>
                  </td>
                </tr>
              </thead>

              {/* Running Footer repeated on every printed PDF page */}
              <tfoot>
                <tr>
                  <td className="border-t border-slate-300 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span>
                        <strong className="text-indigo-950">
                          {MANDATORY_WATERMARK_TEXT} (Amar Sapon)
                        </strong>{' '}
                        · Official Watermarked Study Sheet
                      </span>
                      <span>SEBA • CBSE • JEE • NEET • Govt Jobs · AI Learning Hub</span>
                    </div>
                  </td>
                </tr>
              </tfoot>

              {/* Main Flowing Study Content */}
              <tbody>
                <tr>
                  <td className="py-5">
                    <div className="border-b border-slate-200 pb-3">
                      <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                        {spec.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">{spec.subtitle}</p>
                    </div>

                    <div className="mt-5 space-y-6">
                      {spec.sections
                        .filter((sec) => sec.items.length > 0)
                        .map((sec, sIdx) => (
                          <section key={sIdx} className="space-y-3">
                            <h3 className="pdf-heading-avoid-after border-b border-indigo-200 pb-1.5 text-sm font-bold text-indigo-950">
                              {sec.heading}
                            </h3>
                            <div className="space-y-3">
                              {sec.items.map((item, iIdx) => (
                                <div
                                  key={iIdx}
                                  className="pdf-item-avoid-break border-b border-slate-200 pb-3 last:border-none"
                                >
                                  {item.kicker && (
                                    <p className="text-[11px] font-bold text-indigo-800">
                                      {item.kicker}
                                    </p>
                                  )}
                                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                                    {item.title}
                                  </p>
                                  {item.body && (
                                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                                      {item.body}
                                    </p>
                                  )}
                                  {item.bullets && item.bullets.length > 0 && (
                                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-800">
                                      {item.bullets.map((b, bIdx) => (
                                        <li key={bIdx}>{b}</li>
                                      ))}
                                    </ul>
                                  )}
                                  {item.meta && (
                                    <p className="mt-1.5 text-xs font-medium text-slate-700">
                                      {item.meta}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </section>
                        ))}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
};
