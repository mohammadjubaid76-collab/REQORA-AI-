import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { AnalysisResult, ChecklistItem, ProjectBrief } from '../types/reqora';
import { formatBriefMarkdown, formatCompleteBriefForCopy } from '../utils/briefFormatter';
import { copyTextToClipboard, downloadMarkdownFile } from '../utils/clipboard';

interface EditableBriefPanelProps {
  analysis: AnalysisResult;
  analysisSource: 'gemini' | 'demo';
  brief: ProjectBrief;
  checklist: ChecklistItem[];
  isSavedAnalysis?: boolean;
  isSavingEdits?: boolean;
  hasUnsavedEdits?: boolean;
  saveFeedback?: { ok: boolean; text: string } | null;
  onSaveEdits?: () => void;
  onChangeBrief: (next: ProjectBrief) => void;
  onExportOrCopy?: () => void;
}

type ArraySectionKey = 'confirmedScope' | 'deliverables' | 'constraints' | 'toBeConfirmed';

const SECTIONS: Array<{
  key: ArraySectionKey;
  title: string;
  helper: string;
  emptyText: string;
  placeholder: string;
}> = [
  {
    key: 'confirmedScope',
    title: 'Confirmed Scope',
    helper: 'Confirmed client statements only',
    emptyText: 'No confirmed scope items.',
    placeholder: 'Add a confirmed scope item...',
  },
  {
    key: 'deliverables',
    title: 'Deliverables',
    helper: 'Confirmed deliverables only',
    emptyText: 'No confirmed deliverables.',
    placeholder: 'Add a confirmed deliverable...',
  },
  {
    key: 'constraints',
    title: 'Constraints',
    helper: 'Stated limits or timing notes',
    emptyText: 'No constraints stated.',
    placeholder: 'Add a constraint...',
  },
  {
    key: 'toBeConfirmed',
    title: 'To Be Confirmed',
    helper: 'Unclear or missing details awaiting client confirmation',
    emptyText: 'All items confirmed.',
    placeholder: 'Add an open item to confirm with the client...',
  },
];

export function EditableBriefPanel({
  analysis,
  analysisSource,
  brief,
  checklist,
  isSavedAnalysis = false,
  isSavingEdits = false,
  hasUnsavedEdits = false,
  saveFeedback = null,
  onSaveEdits,
  onChangeBrief,
  onExportOrCopy,
}: EditableBriefPanelProps) {
  const [copyFeedback, setCopyFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [newInputs, setNewInputs] = useState<Record<ArraySectionKey, string>>({
    confirmedScope: '',
    deliverables: '',
    constraints: '',
    toBeConfirmed: '',
  });

  const handleCopyBrief = async () => {
    const formatted = formatCompleteBriefForCopy(analysis, brief, checklist, analysisSource);
    const result = await copyTextToClipboard(formatted);
    setCopyFeedback({
      ok: result.success,
      text: result.success ? 'Brief copied to clipboard.' : result.message,
    });
    if (result.success) {
      onExportOrCopy?.();
    }
    setTimeout(() => setCopyFeedback(null), 3500);
  };

  const handleExportMarkdown = () => {
    const markdown = formatBriefMarkdown(analysis, brief, checklist, analysisSource);
    const result = downloadMarkdownFile(analysis.projectTitle, markdown);
    setCopyFeedback({
      ok: result.success,
      text: result.message,
    });
    if (result.success) {
      onExportOrCopy?.();
    }
    setTimeout(() => setCopyFeedback(null), 3500);
  };

  const updateItem = (section: ArraySectionKey, index: number, value: string) => {
    onChangeBrief({
      ...brief,
      [section]: brief[section].map((item, i) => (i === index ? value : item)),
    });
  };

  const removeItem = (section: ArraySectionKey, index: number) => {
    onChangeBrief({
      ...brief,
      [section]: brief[section].filter((_, i) => i !== index),
    });
  };

  const addItem = (section: ArraySectionKey) => {
    const val = newInputs[section].trim();
    if (!val) return;
    onChangeBrief({
      ...brief,
      [section]: [...brief[section], val],
    });
    setNewInputs((prev) => ({ ...prev, [section]: '' }));
  };

  return (
    <section
      aria-labelledby="brief-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="brief-heading" className="text-base font-semibold text-[#143D2B]">
            Editable Project Brief
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Confirmed scope and deliverables only. Unconfirmed details remain under "To Be Confirmed."
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {saveFeedback && (
            <span
              role={saveFeedback.ok ? 'status' : 'alert'}
              className={`text-xs font-medium ${
                saveFeedback.ok ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {saveFeedback.text}
            </span>
          )}

          {copyFeedback && (
            <span
              role="status"
              className={`text-xs font-medium ${
                copyFeedback.ok ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {copyFeedback.text}
            </span>
          )}

          {isSavedAnalysis && onSaveEdits && (
            <button
              type="button"
              onClick={onSaveEdits}
              disabled={isSavingEdits || !hasUnsavedEdits}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#EEF5F2] hover:bg-[#DFECE6] border border-[#B7D5C9] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
            >
              {isSavingEdits ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {hasUnsavedEdits ? 'Save edits' : 'Saved'}
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export (.md)
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            {copyFeedback?.ok && copyFeedback.text.includes('copied') ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Copied brief
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy brief
              </>
            )}
          </button>
        </div>
      </div>

      {/* Human review required notice */}
      <div className="px-6 py-3 bg-[#FEF7E6] border-b border-[#F2DFB3] flex items-center gap-2.5 text-xs text-[#78350F]">
        <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">Human review required:</strong> Verify all brief fields and confirm open items directly with your client before quoting or committing to delivery.
        </span>
      </div>

      <div className="divide-y divide-[#EAE5DC]">
        {/* Objective */}
        <div className="p-6 space-y-2">
          <label htmlFor="brief-objective-input" className="block text-xs font-semibold text-[#143D2B]">
            Objective
          </label>
          <textarea
            id="brief-objective-input"
            value={brief.objective}
            onChange={(e) => onChangeBrief({ ...brief, objective: e.target.value })}
            rows={3}
            className="w-full rounded-md border border-[#D4CEC1] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#17231D] focus:border-[#143D2B] focus:outline-none focus:ring-2 focus:ring-[#143D2B]/15 leading-relaxed"
          />
        </div>

        {/* Editable List Sections */}
        {SECTIONS.map((sec) => {
          const items = brief[sec.key];
          return (
            <div key={sec.key} className="p-6 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#143D2B]">
                  {sec.title} ({items.length})
                </h3>
                <span className="text-[11px] text-[#526058]">{sec.helper}</span>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-[#6B7770]">{sec.emptyText}</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((item, idx) => (
                    <li key={`${sec.key}-${idx}`} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => updateItem(sec.key, idx, e.target.value)}
                        aria-label={`${sec.title} item ${idx + 1}`}
                        className="flex-1 rounded-md border border-[#DFDAD0] bg-[#FFFDF9] px-3 py-1.5 text-sm text-[#17231D] focus:border-[#143D2B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(sec.key, idx)}
                        aria-label={`Remove ${sec.title} item ${idx + 1}`}
                        className="p-1.5 text-[#7B867F] hover:text-[#B91C1C] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newInputs[sec.key]}
                  onChange={(e) =>
                    setNewInputs((prev) => ({ ...prev, [sec.key]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addItem(sec.key);
                    }
                  }}
                  placeholder={sec.placeholder}
                  aria-label={`Add item to ${sec.title}`}
                  className="flex-1 rounded-md border border-[#D4CEC1] bg-white px-3 py-1.5 text-xs text-[#17231D] placeholder:text-[#86918B] focus:border-[#143D2B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addItem(sec.key)}
                  disabled={!newInputs[sec.key].trim()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
