import React from 'react';
import { MANDATORY_WATERMARK_SUBTEXT, MANDATORY_WATERMARK_TEXT } from '../utils/pdfExport';
import { WatermarkSvgOverlay } from './WatermarkedPdfModal';

/**
 * Print-only fallback watermark layer mounted at the application root.
 * Ensures that even direct browser printing (Ctrl+P / Save as PDF) on any view
 * carries the mandatory "আমাৰ সপোন" diagonal watermark and print header/footer.
 * Automatically hidden on screen and hidden when WatermarkedPdfModal is active.
 */
export const GlobalPrintWatermark: React.FC = () => (
  <div className="global-print-watermark-root hidden" aria-hidden="true">
    <WatermarkSvgOverlay className="pdf-watermark-fixed pointer-events-none" />
    <div className="global-print-header">
      <strong>{MANDATORY_WATERMARK_TEXT} · Amar Sapon</strong>
      <span>{MANDATORY_WATERMARK_SUBTEXT}</span>
    </div>
    <div className="global-print-footer">
      <strong>{MANDATORY_WATERMARK_TEXT} (Amar Sapon)</strong>
      <span>Official Watermarked Educational Print</span>
    </div>
  </div>
);
