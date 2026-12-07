import { useEffect, useState } from 'react';
import { Check, Copy, Download, PlusCircle } from 'lucide-react';
import { AnalysisSkeleton } from './components/AnalysisSkeleton';
import { ChecklistPanel } from './components/ChecklistPanel';
import { CopyExportPanel } from './components/CopyExportPanel';
import { EditableBriefPanel } from './components/EditableBriefPanel';
import { EmptyWorkspaceState } from './components/EmptyWorkspaceState';
import { IntakeCard } from './components/IntakeCard';
import { PrintableBriefDocument } from './components/PrintableBriefDocument';
import { QuestionsPanel } from './components/QuestionsPanel';
import { ReadinessSummary } from './components/ReadinessSummary';
import { RequirementsPanel } from './components/RequirementsPanel';
import { SystemWorkflow, WorkflowFailure } from './components/SystemWorkflow';
import {
  analyzeClientRequestMock,
  BAKERY_EXAMPLE_REQUEST,
} from './data/mockAnalysis';
import {
  FrontendAnalysisResultSchema,
  MAX_CLIENT_REQUEST_LENGTH,
  MIN_CLIENT_REQUEST_LENGTH,
} from './lib/schemas';
import { AnalysisResult, ChecklistItem, ProjectBrief } from './types/reqora';
import { formatBriefMarkdown, formatCompleteBriefForCopy } from './utils/briefFormatter';
import { copyTextToClipboard, downloadMarkdownFile } from './utils/clipboard';

function mapErrorCodeToWorkflowStep(code: string | undefined, status: number): number {
  switch (code) {
    case 'INVALID_INPUT':
      return 1;
    case 'MALFORMED_REQUEST_JSON':
      return 2;
    case 'NOT_FOUND':
    case 'TIMEOUT':
      return 3;
    case 'MISSING_API_KEY':
    case 'API_KEY_INVALID':
    case 'RATE_LIMITED':
    case 'MODEL_UNAVAILABLE':
    case 'UPSTREAM_ERROR':
    case 'INTERNAL_ERROR':
      return 4;
    case 'EVIDENCE_VALIDATION_FAILED':
      return 6;
    case 'SCHEMA_VALIDATION_FAILED':
    case 'INVALID_MODEL_OUTPUT':
      return 7;
    default:
      return status >= 500 ? 4 : 3;
  }
}

export default function App() {
  const [clientRequest, setClientRequest] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [demoAvailable, setDemoAvailable] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'gemini' | 'demo'>('gemini');
  const [editedBrief, setEditedBrief] = useState<ProjectBrief | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [hasEdited, setHasEdited] = useState(false);
  const [hasExportedOrCopied, setHasExportedOrCopied] = useState(false);
  const [workflowFailure, setWorkflowFailure] = useState<WorkflowFailure | null>(null);
  const [headerCopyFeedback, setHeaderCopyFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.geminiConfigured === 'boolean') {
          setGeminiConfigured(data.geminiConfigured);
        }
      })
      .catch(() => {
        // Ignore silent mount health check errors; user action will surface clear error if server is down
      });
    return () => {
      active = false;
    };
  }, []);

  const applyResult = (result: AnalysisResult, source: 'gemini' | 'demo') => {
    setAnalysis(result);
    setAnalysisSource(source);
    setEditedBrief({
      objective: result.brief.objective,
      confirmedScope: [...result.brief.confirmedScope],
      deliverables: [...result.brief.deliverables],
      constraints: [...result.brief.constraints],
      toBeConfirmed: [...result.brief.toBeConfirmed],
    });
    setChecklist(result.checklist.map((item) => ({ ...item })));
    setHasEdited(false);
    setHasExportedOrCopied(false);
    setApiError(null);
    setDemoAvailable(false);
    setWorkflowFailure(null);
  };

  const handleLoadExample = () => {
    setClientRequest(BAKERY_EXAMPLE_REQUEST);
    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setWorkflowFailure(null);
  };

  const handleAnalyzeRequest = async () => {
    if (isAnalyzing) return;

    const trimmed = clientRequest.trim();
    if (trimmed.length < MIN_CLIENT_REQUEST_LENGTH) {
      const msg = 'Please paste a client request before clicking "Analyze request."';
      setValidationError(msg);
      setWorkflowFailure({
        stepNumber: 1,
        message: msg,
        demoAvailable: true,
      });
      return;
    }
    if (trimmed.length > MAX_CLIENT_REQUEST_LENGTH) {
      const msg = `Client request cannot exceed ${MAX_CLIENT_REQUEST_LENGTH.toLocaleString()} characters.`;
      setValidationError(msg);
      setWorkflowFailure({
        stepNumber: 1,
        message: msg,
        demoAvailable: false,
      });
      return;
    }

    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setWorkflowFailure(null);
    setIsAnalyzing(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 65_000);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: trimmed }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          payload && typeof payload.error === 'string'
            ? payload.error
            : `Analysis request failed (status ${response.status}).`;
        const canDemo = Boolean(payload?.demoAvailable ?? true);
        const failedStep = mapErrorCodeToWorkflowStep(
          typeof payload?.code === 'string' ? payload.code : undefined,
          response.status
        );
        if (payload?.code === 'MISSING_API_KEY') {
          setGeminiConfigured(false);
        }
        setDemoAvailable(canDemo);
        setApiError(message);
        setWorkflowFailure({
          stepNumber: failedStep,
          message,
          demoAvailable: canDemo,
        });
        return;
      }

      const validated = FrontendAnalysisResultSchema.safeParse(payload);
      if (!validated.success) {
        const msg =
          'Received an unexpected response shape from /api/analyze. Please retry or use Demo Mode.';
        setDemoAvailable(true);
        setApiError(msg);
        setWorkflowFailure({
          stepNumber: 7,
          message: msg,
          demoAvailable: true,
        });
        return;
      }

      setGeminiConfigured(true);
      applyResult(validated.data, 'gemini');
    } catch (err: unknown) {
      setDemoAvailable(true);
      const message =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'The analysis request timed out while waiting for the server. Please retry or use Demo Mode.'
          : 'Could not reach the /api/analyze endpoint. Check that the server is running or try Demo Mode.';
      setApiError(message);
      setWorkflowFailure({
        stepNumber: 3,
        message,
        demoAvailable: true,
      });
    } finally {
      window.clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  };

  const handleRunDemoMode = () => {
    const trimmed = clientRequest.trim() || BAKERY_EXAMPLE_REQUEST;
    if (!clientRequest.trim()) {
      setClientRequest(BAKERY_EXAMPLE_REQUEST);
    }
    setValidationError(null);
    const result = analyzeClientRequestMock(trimmed);
    applyResult(result, 'demo');
  };

  const handleNewAnalysis = () => {
    if (isAnalyzing) return;
    setClientRequest('');
    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setWorkflowFailure(null);
    setAnalysis(null);
    setEditedBrief(null);
    setChecklist([]);
    setHasEdited(false);
    setHasExportedOrCopied(false);
    setHeaderCopyFeedback(null);
  };

  const handleBriefChange = (nextBrief: ProjectBrief) => {
    setEditedBrief(nextBrief);
    setHasEdited(true);
  };

  const handleToggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
    setHasEdited(true);
  };

  const handleCopyBrief = async () => {
    if (!analysis || !editedBrief) return;
    const text = formatCompleteBriefForCopy(analysis, editedBrief, checklist, analysisSource);
    const result = await copyTextToClipboard(text);
    setHeaderCopyFeedback({
      ok: result.success,
      text: result.success ? 'Brief copied to clipboard.' : result.message,
    });
    if (result.success) {
      setHasExportedOrCopied(true);
    }
    setTimeout(() => setHeaderCopyFeedback(null), 3500);
  };

  const handleExportMarkdown = () => {
    if (!analysis || !editedBrief) return;
    const markdown = formatBriefMarkdown(analysis, editedBrief, checklist, analysisSource);
    const result = downloadMarkdownFile(analysis.projectTitle, markdown);
    setHeaderCopyFeedback({
      ok: result.success,
      text: result.message,
    });
    if (result.success) {
      setHasExportedOrCopied(true);
    }
    setTimeout(() => setHeaderCopyFeedback(null), 3500);
  };

  const trimmedLength = clientRequest.trim().length;
  const hasValidInput =
    trimmedLength >= MIN_CLIENT_REQUEST_LENGTH &&
    clientRequest.length <= MAX_CLIENT_REQUEST_LENGTH;

  const workflowPhase: 'idle' | 'analyzing' | 'completed' | 'demo' | 'error' = isAnalyzing
    ? 'analyzing'
    : workflowFailure
      ? 'error'
      : analysis
        ? analysisSource === 'demo'
          ? 'demo'
          : 'completed'
        : 'idle';

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#17231D] flex flex-col print:bg-white">
      {/* Header */}
      <header className="bg-[#143D2B] text-[#FAF7F0] border-b border-[#0E2C1F] print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Reqora AI
            </span>
            <span className="hidden sm:inline text-xs text-[#CBE4DA] truncate">
              Turn ambiguity into clarity.
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleNewAnalysis}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#FAF7F0] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              New analysis
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8 print:hidden">
        {/* Welcoming Heading & Workflow Explanation */}
        <section className="max-w-3xl space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#143D2B] tracking-tight">
            Turn vague client requests into structured project briefs
          </h1>
          <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
            Paste a client email or project inquiry below. Reqora AI classifies every requirement as Confirmed, Unclear, or Missing, links findings to exact source quotes, builds a confirmed-only brief you can edit, and prepares prioritized questions for your client.
          </p>
        </section>

        {/* Client Request Intake */}
        {!analysis && (
          <IntakeCard
            clientRequest={clientRequest}
            isAnalyzing={isAnalyzing}
            validationError={validationError}
            apiError={apiError}
            demoAvailable={demoAvailable}
            geminiConfigured={geminiConfigured}
            onChangeRequest={(val) => {
              setClientRequest(val);
              if (validationError && val.trim()) {
                setValidationError(null);
              }
              if (apiError || workflowFailure) {
                setApiError(null);
                setDemoAvailable(false);
                setWorkflowFailure(null);
              }
            }}
            onLoadExample={handleLoadExample}
            onAnalyze={handleAnalyzeRequest}
            onRunDemoMode={handleRunDemoMode}
            onClear={() => {
              setClientRequest('');
              setValidationError(null);
              setApiError(null);
              setDemoAvailable(false);
              setWorkflowFailure(null);
            }}
          />
        )}

        {/* Live End-to-End System Workflow */}
        <SystemWorkflow
          phase={workflowPhase}
          hasValidInput={hasValidInput}
          hasEdited={hasEdited}
          hasExportedOrCopied={hasExportedOrCopied}
          failure={workflowFailure}
          onRetry={hasValidInput && !isAnalyzing ? handleAnalyzeRequest : undefined}
          onRunDemoMode={!isAnalyzing ? handleRunDemoMode : undefined}
        />

        {/* Empty State before Analysis */}
        {!analysis && !isAnalyzing && (
          <>
            <EmptyWorkspaceState />
            <CopyExportPanel
              analysis={null}
              analysisSource={analysisSource}
              brief={null}
              checklist={[]}
              isAnalyzing={isAnalyzing}
            />
          </>
        )}

        {/* Loading State */}
        {isAnalyzing && <AnalysisSkeleton />}

        {/* Analysis Results Workspace */}
        {!isAnalyzing && analysis && editedBrief && (
          <div className="space-y-8">
            <ReadinessSummary analysis={analysis} analysisSource={analysisSource} />

            <RequirementsPanel requirements={analysis.requirements} />

            <EditableBriefPanel
              analysis={analysis}
              analysisSource={analysisSource}
              brief={editedBrief}
              checklist={checklist}
              onChangeBrief={handleBriefChange}
              onExportOrCopy={() => setHasExportedOrCopied(true)}
            />

            <ChecklistPanel
              checklist={checklist}
              onToggleItem={handleToggleChecklistItem}
            />

            <QuestionsPanel
              analysis={analysis}
              onCopied={() => setHasExportedOrCopied(true)}
            />

            <CopyExportPanel
              analysis={analysis}
              analysisSource={analysisSource}
              brief={editedBrief}
              checklist={checklist}
              isAnalyzing={isAnalyzing}
              onExportOrCopy={() => setHasExportedOrCopied(true)}
            />

            {/* Footer Action Bar */}
            <div className="pt-4 pb-6 border-t border-[#E4DFD3] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#526058]">
                {headerCopyFeedback ? (
                  <span
                    role="status"
                    className={`font-medium ${
                      headerCopyFeedback.ok ? 'text-[#15803D]' : 'text-[#B45309]'
                    }`}
                  >
                    {headerCopyFeedback.text}
                  </span>
                ) : (
                  <span>
                    {analysisSource === 'gemini'
                      ? 'Live Gemini analysis complete. Review all brief items and quotes before sending to your client.'
                      : 'Demo mode sample output (local mock). Configure GEMINI_API_KEY for live Gemini analysis.'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export (.md)
                </button>
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#143D2B] bg-white hover:bg-[#F3EFE4] border border-[#D4CEC1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {headerCopyFeedback?.ok && headerCopyFeedback.text.includes('copied') ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                      Copied brief
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy brief
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleNewAnalysis}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  New analysis
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {!isAnalyzing && analysis && editedBrief && (
        <PrintableBriefDocument
          analysis={analysis}
          analysisSource={analysisSource}
          brief={editedBrief}
          checklist={checklist}
        />
      )}
    </div>
  );
}
