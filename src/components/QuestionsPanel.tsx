import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AnalysisResult, PriorityLevel } from '../types/reqora';
import { formatQuestionsForCopy } from '../utils/briefFormatter';
import { copyTextToClipboard } from '../utils/clipboard';
import { PriorityBadge } from './StatusLabel';

interface QuestionsPanelProps {
  analysis: AnalysisResult;
  onCopied?: () => void;
}

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function QuestionsPanel({ analysis, onCopied }: QuestionsPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [singleCopyWarning, setSingleCopyWarning] = useState<string | null>(null);
  const [allCopyFeedback, setAllCopyFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const sortedQuestions = useMemo(() => {
    return [...analysis.questions].sort(
      (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    );
  }, [analysis.questions]);

  const handleCopySingle = async (id: string, question: string, reason: string) => {
    const result = await copyTextToClipboard(`${question}\n(Reason: ${reason})`);
    if (result.success) {
      setCopiedId(id);
      setSingleCopyWarning(null);
      onCopied?.();
      setTimeout(() => setCopiedId(null), 1800);
    } else {
      setSingleCopyWarning(result.message);
      setTimeout(() => setSingleCopyWarning(null), 3500);
    }
  };

  const handleCopyAll = async () => {
    const formatted = formatQuestionsForCopy(analysis);
    const result = await copyTextToClipboard(formatted);
    setAllCopyFeedback({
      ok: result.success,
      text: result.success ? 'All questions copied to clipboard.' : result.message,
    });
    if (result.success) {
      onCopied?.();
    }
    setTimeout(() => setAllCopyFeedback(null), 3500);
  };

  return (
    <section
      aria-labelledby="questions-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="questions-heading" className="text-base font-semibold text-[#143D2B]">
            Client Clarification Questions ({sortedQuestions.length})
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Prioritized questions to send to the client before confirming timeline, scope, or price.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {allCopyFeedback && (
            <span
              role="status"
              className={`text-xs font-medium ${
                allCopyFeedback.ok ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {allCopyFeedback.text}
            </span>
          )}

          <button
            type="button"
            onClick={handleCopyAll}
            disabled={sortedQuestions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            {allCopyFeedback?.ok ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                Copied all questions
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy all questions
              </>
            )}
          </button>
        </div>
      </div>

      {singleCopyWarning && (
        <div
          role="status"
          className="px-6 py-2.5 bg-[#FEF7E6] border-b border-[#F2DFB3] text-xs text-[#78350F]"
        >
          {singleCopyWarning}
        </div>
      )}

      {sortedQuestions.length === 0 ? (
        <div className="p-6 text-sm text-[#526058]">
          No clarification questions generated.
        </div>
      ) : (
        <div className="divide-y divide-[#EAE5DC]">
          {sortedQuestions.map((q) => {
            const isCopied = copiedId === q.id;
            return (
              <article
                key={q.id}
                className="p-5 sm:px-6 flex items-start justify-between gap-4 hover:bg-[#FCFBF7]/70 transition-colors"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#526058]">
                    <PriorityBadge priority={q.priority} />
                    {q.relatedRequirementId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#143D2B] tabular-nums">
                          {q.relatedRequirementId}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-[#17231D] leading-relaxed">
                    {q.question}
                  </p>

                  <p className="text-xs text-[#435149] leading-relaxed">
                    <span className="font-medium text-[#17231D]">Why it matters: </span>
                    {q.reason}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySingle(q.id, q.question, q.reason)}
                  aria-label={`Copy question: ${q.question}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3A4740] bg-white hover:bg-[#F5F1E8] border border-[#D4CEC1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
