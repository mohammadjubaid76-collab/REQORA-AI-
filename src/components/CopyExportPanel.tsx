import { useState } from 'react';
import { Check, Copy, Download, FileDown, Printer } from 'lucide-react';
import { AnalysisResult, ChecklistItem, ProjectBrief } from '../types/reqora';
import { formatBriefMarkdown, formatCompleteBriefForCopy } from '../utils/briefFormatter';
import {
  copyTextToClipboard,
  downloadMarkdownFile,
  triggerBrowserPrint,
} from '../utils/clipboard';

interface CopyExportPanelProps {
  analysis: AnalysisResult | null;
  analysisSource: 'gemini' | 'demo';
  brief: ProjectBrief | null;
  checklist: ChecklistItem[];
  isAnalyzing: boolean;
  onExportOrCopy?: () => void;
}

export function CopyExportPanel({
  analysis,
  analysisSource,
  brief,
  checklist,
  isAnalyzing,
  onExportOrCopy,
}: CopyExportPanelProps) {
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    action: 'copy' | 'print' | 'pdf' | 'md';
    text: string;
  } | null>(null);

  const isReady = Boolean(!isAnalyzing && analysis && brief);

  const showFeedback = (
    ok: boolean,
    action: 'copy' | 'print' | 'pdf' | 'md',
    text: string
  ) => {
    setFeedback({ ok, action, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  };

  const handleCopy = async () => {
    if (!analysis || !brief) return;
    const text = formatCompleteBriefForCopy(analysis, brief, checklist, analysisSource);
    const result = await copyTextToClipboard(text);
    showFeedback(
      result.success,
      'copy',
      result.success
        ? 'Complete brief (requirements, evidence, checklist, and questions) copied to clipboard.'
        : result.message
    );
    if (result.success) {
      onExportOrCopy?.();
    }
  };

  const handlePrint = () => {
    if (!analysis || !brief) return;
    const result = triggerBrowserPrint('print');
    showFeedback(result.success, 'print', result.message);
    if (result.success) {
      onExportOrCopy?.();
    }
  };

  const handlePdfExport = () => {
    if (!analysis || !brief) return;
    const result = triggerBrowserPrint('pdf');
    showFeedback(result.success, 'pdf', result.message);
    if (result.success) {
      onExportOrCopy?.();
    }
  };

  const handleMarkdownExport = () => {
    if (!analysis || !brief) return;
    const markdown = formatBriefMarkdown(analysis, brief, checklist, analysisSource);
    const result = downloadMarkdownFile(analysis.projectTitle, markdown);
    showFeedback(result.success, 'md', result.message);
    if (result.success) {
      onExportOrCopy?.();
    }
  };

  return (
    <section
      aria-labelledby="copy-export-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 id="copy-export-heading" className="text-base font-semibold text-[#143D2B]">
            Copy / Export Brief
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            {isReady
              ? 'Includes your edited brief, classified requirements with evidence quotes, checklist, and prioritized questions.'
              : 'Run an analysis (or Demo Mode) to unlock Copy, Print, and Save as PDF options for your brief.'}
          </p>
        </div>

        <span className="text-xs font-medium text-[#526058] whitespace-nowrap shrink-0">
          {isReady
            ? analysisSource === 'gemini'
              ? 'Live Gemini Output'
              : 'Demo Mode (Local Mock)'
            : 'Waiting for analysis'}
        </span>
      </div>

      <div className="p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!isReady}
            aria-disabled={!isReady}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            {feedback?.ok && feedback.action === 'copy' ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Copied brief
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!isReady}
            aria-disabled={!isReady}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            <Printer className="w-4 h-4 text-[#1E6F68]" aria-hidden="true" />
            Print
          </button>

          <button
            type="button"
            onClick={handlePdfExport}
            disabled={!isReady}
            aria-disabled={!isReady}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-[#143D2B] bg-[#EEF5F2] hover:bg-[#DFECE6] border border-[#B7D5C9] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            <FileDown className="w-4 h-4 text-[#143D2B]" aria-hidden="true" />
            PDF Export
          </button>

          <button
            type="button"
            onClick={handleMarkdownExport}
            disabled={!isReady}
            aria-disabled={!isReady}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-medium text-[#3A4740] bg-white hover:bg-[#F5F1E8] border border-[#D4CEC1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export (.md)
          </button>
        </div>

        <p className="text-xs text-[#526058] leading-relaxed">
          {isReady
            ? 'For PDF Export, the browser print dialog opens with navigation and form controls hidden—select "Save as PDF" as the destination.'
            : 'Once an analysis completes, you can copy the full structured brief, print a clean brief layout, or save it as a PDF.'}
        </p>

        {feedback && (
          <div
            role={feedback.ok ? 'status' : 'alert'}
            className={`rounded-md border px-4 py-3 text-xs font-medium ${
              feedback.ok
                ? 'border-[#B7DFC5] bg-[#F2FBF5] text-[#14532D]'
                : 'border-[#E6B8B3] bg-[#FDF4F3] text-[#7F2318]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </section>
  );
}
