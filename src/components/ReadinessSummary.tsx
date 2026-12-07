import { Info } from 'lucide-react';
import { AnalysisResult } from '../types/reqora';

interface ReadinessSummaryProps {
  analysis: AnalysisResult;
  analysisSource: 'gemini' | 'demo';
}

export function ReadinessSummary({ analysis, analysisSource }: ReadinessSummaryProps) {
  const confirmedCount = analysis.requirements.filter((r) => r.status === 'confirmed').length;
  const unclearCount = analysis.requirements.filter((r) => r.status === 'unclear').length;
  const missingCount = analysis.requirements.filter((r) => r.status === 'missing').length;

  const { readiness } = analysis;
  const readinessColor =
    readiness.label === 'Ready for review'
      ? 'text-[#15803D]'
      : readiness.label === 'Partially clear'
        ? 'text-[#B45309]'
        : 'text-[#B91C1C]';

  return (
    <div className="space-y-4">
      {analysisSource === 'demo' && (
        <div
          role="status"
          className="rounded-lg border border-[#D97706]/50 bg-[#FEF7E6] px-4 py-3 flex items-start gap-2.5 text-xs text-[#78350F]"
        >
          <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Demo Mode (Local Mock Data): </strong>
            This output was generated locally using fallback sample analysis, not live Gemini AI. Configure <code className="font-mono">GEMINI_API_KEY</code> on the server for live analysis.
          </div>
        </div>
      )}

      <section aria-labelledby="summary-heading" className="bg-white border border-[#DFDAD0] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-medium text-[#526058]">
              {analysisSource === 'gemini'
                ? 'Analysis Results · Verified Gemini Output'
                : 'Analysis Results · Local Demo Mode'}
            </div>
            <h2 id="summary-heading" className="text-2xl font-semibold text-[#143D2B] tracking-tight">
              {analysis.projectTitle}
            </h2>
            <p className="text-sm text-[#313E37] leading-relaxed">
              {analysis.projectSummary}
            </p>
          </div>

        <div className="lg:w-80 shrink-0 bg-[#FAF7F0] border border-[#DFDAD0] rounded-lg p-4 space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-semibold text-[#526058]">Project-readiness score</span>
            <span className={`text-xs font-semibold ${readinessColor}`}>{readiness.label}</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold font-mono text-[#143D2B] tabular-nums">
              {readiness.score}
            </span>
            <span className="text-xs font-mono text-[#526058] tabular-nums">/ 100</span>
          </div>
          <p className="text-xs text-[#435149] leading-relaxed">{readiness.explanation}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#EAE5DC]">
        <div>
          <div className="text-xs text-[#526058]">Total requirements</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#143D2B] tabular-nums">
            {analysis.requirements.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#526058]">Confirmed</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#15803D] tabular-nums">
            {confirmedCount}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#526058]">Unclear</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#B45309] tabular-nums">
            {unclearCount}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#526058]">Missing</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#B91C1C] tabular-nums">
            {missingCount}
          </div>
        </div>
      </div>
      </section>
    </div>
  );
}
