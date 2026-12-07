import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  PlusCircle,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AnalysisSkeleton } from './components/AnalysisSkeleton';
import { AuthView } from './components/AuthView';
import { ChecklistPanel } from './components/ChecklistPanel';
import { CopyExportPanel } from './components/CopyExportPanel';
import { EditableBriefPanel } from './components/EditableBriefPanel';
import { EmptyWorkspaceState } from './components/EmptyWorkspaceState';
import { HistorySidebar } from './components/HistorySidebar';
import { IntakeCard } from './components/IntakeCard';
import { PricingView } from './components/PricingView';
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
import type {
  AnalysisResult,
  ChecklistItem,
  ProjectBrief,
  PublicUser,
  SavedAnalysisRecord,
  SavedAnalysisSummary,
  UsageSummary,
} from './types/reqora';
import { apiFetch, clearInMemoryAuthToken } from './utils/apiClient';
import { formatBriefMarkdown, formatCompleteBriefForCopy } from './utils/briefFormatter';
import { copyTextToClipboard, downloadMarkdownFile } from './utils/clipboard';
import { isUserProActive } from './utils/planHelpers';

type AppRoute = '/' | '/dashboard' | '/pricing' | '/account' | '/signin' | '/signup';

function normalizeRoute(pathname: string): AppRoute {
  switch (pathname) {
    case '/dashboard':
    case '/pricing':
    case '/account':
    case '/signin':
    case '/signup':
      return pathname;
    default:
      return '/';
  }
}

function mapErrorCodeToWorkflowStep(code: string | undefined, status: number): number {
  switch (code) {
    case 'INVALID_INPUT':
      return 1;
    case 'MALFORMED_REQUEST_JSON':
      return 2;
    case 'UNAUTHORIZED':
    case 'PLAN_LIMIT_REACHED':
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
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );
  const [postAuthRoute, setPostAuthRoute] = useState<AppRoute>('/dashboard');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  // Auth & account state
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [stripeConfigured, setStripeConfigured] = useState(false);

  // Saved analysis history state
  const [historyItems, setHistoryItems] = useState<SavedAnalysisSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);

  // Workspace / Demo Sandbox state
  const [showDemoSandbox, setShowDemoSandbox] = useState(false);
  const [clientRequest, setClientRequest] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [demoAvailable, setDemoAvailable] = useState(false);
  const [planLimitReached, setPlanLimitReached] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'gemini' | 'demo'>('gemini');
  const [editedBrief, setEditedBrief] = useState<ProjectBrief | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [hasEdited, setHasEdited] = useState(false);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [isSavingEdits, setIsSavingEdits] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [hasExportedOrCopied, setHasExportedOrCopied] = useState(false);
  const [workflowFailure, setWorkflowFailure] = useState<WorkflowFailure | null>(null);
  const [headerCopyFeedback, setHeaderCopyFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const navigate = useCallback((nextRoute: AppRoute, options?: { replace?: boolean }) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      if (options?.replace) {
        window.history.replaceState(null, '', nextRoute);
      } else {
        window.history.pushState(null, '', nextRoute);
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await apiFetch('/api/analyses');
      const data = (await res.json().catch(() => null)) as {
        analyses?: SavedAnalysisSummary[];
        error?: string;
      } | null;
      if (!res.ok || !data?.analyses) {
        setHistoryError(data?.error ?? 'Unable to load saved analyses.');
        return;
      }
      setHistoryItems(data.analyses);
    } catch {
      setHistoryError('Could not connect to load saved history.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        setCurrentUser(null);
        setUsage(null);
        return;
      }
      const data = (await res.json()) as {
        user: PublicUser;
        usage: UsageSummary;
        stripeConfigured?: boolean;
      };
      setCurrentUser(data.user);
      setUsage(data.usage);
      if (typeof data.stripeConfigured === 'boolean') {
        setStripeConfigured(data.stripeConfigured);
      }
    } catch {
      // ignore silent refresh error
    }
  }, []);

  // Initial health, session, and query-param checkout banner check
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const checkoutParam = params.get('checkout');
    if (checkoutParam === 'success') {
      setCheckoutNotice(
        'Checkout completed with Stripe. Subscription status updates as soon as the Stripe webhook confirms payment.'
      );
      window.history.replaceState(null, '', window.location.pathname);
    } else if (checkoutParam === 'canceled') {
      setCheckoutNotice('Stripe Checkout was canceled. Your current plan has not changed.');
      window.history.replaceState(null, '', window.location.pathname);
    }

    Promise.all([
      fetch('/api/health')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      apiFetch('/api/auth/me')
        .then(async (r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([health, me]) => {
      if (!active) return;
      if (health) {
        if (typeof health.geminiConfigured === 'boolean') {
          setGeminiConfigured(health.geminiConfigured);
        }
        if (typeof health.stripeConfigured === 'boolean') {
          setStripeConfigured(health.stripeConfigured);
        }
      }
      if (me && me.user && me.usage) {
        setCurrentUser(me.user);
        setUsage(me.usage);
        fetchHistory();
      }
      setAuthLoading(false);
    });

    return () => {
      active = false;
    };
  }, [fetchHistory]);

  const applyResult = (
    result: AnalysisResult,
    source: 'gemini' | 'demo',
    savedId: string | null = null
  ) => {
    setAnalysis(result);
    setAnalysisSource(source);
    setActiveSavedId(savedId);
    setEditedBrief({
      objective: result.brief.objective,
      confirmedScope: [...result.brief.confirmedScope],
      deliverables: [...result.brief.deliverables],
      constraints: [...result.brief.constraints],
      toBeConfirmed: [...result.brief.toBeConfirmed],
    });
    setChecklist(result.checklist.map((item) => ({ ...item })));
    setHasEdited(false);
    setHasUnsavedEdits(false);
    setSaveFeedback(null);
    setHasExportedOrCopied(false);
    setApiError(null);
    setDemoAvailable(false);
    setPlanLimitReached(false);
    setWorkflowFailure(null);
  };

  const resetWorkspace = () => {
    setClientRequest('');
    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setPlanLimitReached(false);
    setWorkflowFailure(null);
    setAnalysis(null);
    setActiveSavedId(null);
    setEditedBrief(null);
    setChecklist([]);
    setHasEdited(false);
    setHasUnsavedEdits(false);
    setSaveFeedback(null);
    setHasExportedOrCopied(false);
    setHeaderCopyFeedback(null);
  };

  const handleLoadExample = () => {
    setClientRequest(BAKERY_EXAMPLE_REQUEST);
    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setPlanLimitReached(false);
    setWorkflowFailure(null);
  };

  const handleAnalyzeRequest = async () => {
    if (isAnalyzing) return;

    if (!currentUser) {
      setPostAuthRoute('/dashboard');
      setAuthNotice('Sign in or create a free account to run and save live Gemini analyses.');
      navigate('/signin');
      return;
    }

    const trimmed = clientRequest.trim();
    if (trimmed.length < MIN_CLIENT_REQUEST_LENGTH) {
      const msg = 'Please paste a client request before clicking "Analyze request."';
      setValidationError(msg);
      setWorkflowFailure({ stepNumber: 1, message: msg, demoAvailable: true });
      return;
    }
    if (trimmed.length > MAX_CLIENT_REQUEST_LENGTH) {
      const msg = `Client request cannot exceed ${MAX_CLIENT_REQUEST_LENGTH.toLocaleString()} characters.`;
      setValidationError(msg);
      setWorkflowFailure({ stepNumber: 1, message: msg, demoAvailable: false });
      return;
    }

    setValidationError(null);
    setApiError(null);
    setDemoAvailable(false);
    setPlanLimitReached(false);
    setWorkflowFailure(null);
    setIsAnalyzing(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 65_000);

    try {
      const response = await apiFetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: trimmed }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as {
        analysis?: unknown;
        savedAnalysis?: SavedAnalysisRecord;
        usage?: UsageSummary;
        error?: string;
        code?: string;
        demoAvailable?: boolean;
        upgradeRequired?: boolean;
      } | null;

      if (!response.ok) {
        const message =
          payload && typeof payload.error === 'string'
            ? payload.error
            : `Analysis request failed (status ${response.status}).`;
        const canDemo = Boolean(payload?.demoAvailable ?? true);
        const failedStep = mapErrorCodeToWorkflowStep(payload?.code, response.status);

        if (payload?.code === 'UNAUTHORIZED') {
          setCurrentUser(null);
          setUsage(null);
          clearInMemoryAuthToken();
          setPostAuthRoute('/dashboard');
          setAuthNotice('Your session expired. Please sign in again to continue.');
          navigate('/signin');
          return;
        }
        if (payload?.code === 'MISSING_API_KEY') {
          setGeminiConfigured(false);
        }
        if (payload?.code === 'PLAN_LIMIT_REACHED' || payload?.upgradeRequired) {
          setPlanLimitReached(true);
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

      const validated = FrontendAnalysisResultSchema.safeParse(payload?.analysis);
      if (!validated.success) {
        const msg =
          'Received an unexpected response shape from /api/analyze. Please retry or use Demo Mode.';
        setDemoAvailable(true);
        setApiError(msg);
        setWorkflowFailure({ stepNumber: 7, message: msg, demoAvailable: true });
        return;
      }

      setGeminiConfigured(true);
      if (payload?.usage) {
        setUsage(payload.usage);
      }

      const savedId = payload?.savedAnalysis?.id ?? null;
      applyResult(validated.data, 'gemini', savedId);
      fetchHistory();
    } catch (err: unknown) {
      setDemoAvailable(true);
      const message =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'The analysis request timed out while waiting for the server. Please retry or use Demo Mode.'
          : 'Could not reach the /api/analyze endpoint. Check that the server is running or try Demo Mode.';
      setApiError(message);
      setWorkflowFailure({ stepNumber: 3, message, demoAvailable: true });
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
    applyResult(result, 'demo', null);
  };

  const handleSelectSavedAnalysis = async (id: string) => {
    if (isAnalyzing) return;
    try {
      const res = await apiFetch(`/api/analyses/${encodeURIComponent(id)}`);
      const data = (await res.json().catch(() => null)) as {
        savedAnalysis?: SavedAnalysisRecord;
        error?: string;
      } | null;

      if (!res.ok || !data?.savedAnalysis) {
        setHistoryError(data?.error ?? 'Unable to open that saved analysis.');
        return;
      }

      const record = data.savedAnalysis;
      setClientRequest(record.requestText);
      setAnalysis(record.analysis);
      setAnalysisSource('gemini');
      setActiveSavedId(record.id);
      setEditedBrief(record.editedBrief);
      setChecklist(record.checklist);
      setHasEdited(false);
      setHasUnsavedEdits(false);
      setSaveFeedback(null);
      setHasExportedOrCopied(false);
      setApiError(null);
      setValidationError(null);
      setWorkflowFailure(null);
    } catch {
      setHistoryError('Network error while loading saved analysis.');
    }
  };

  const handleDeleteSavedAnalysis = async (id: string) => {
    try {
      const res = await apiFetch(`/api/analyses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setHistoryError('Unable to delete the selected analysis.');
        return;
      }
      setHistoryItems((prev) => prev.filter((item) => item.id !== id));
      if (activeSavedId === id) {
        resetWorkspace();
      }
    } catch {
      setHistoryError('Network error while deleting analysis.');
    }
  };

  const handleSaveEdits = async () => {
    if (!activeSavedId || !editedBrief || isSavingEdits) return;
    setIsSavingEdits(true);
    setSaveFeedback(null);
    try {
      const res = await apiFetch(`/api/analyses/${encodeURIComponent(activeSavedId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: editedBrief, checklist }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setSaveFeedback({
          ok: false,
          text: body?.error ?? 'Failed to save brief changes.',
        });
        return;
      }
      setHasUnsavedEdits(false);
      setSaveFeedback({ ok: true, text: 'Edits saved to account.' });
      fetchHistory();
    } catch {
      setSaveFeedback({ ok: false, text: 'Network error while saving edits.' });
    } finally {
      setIsSavingEdits(false);
    }
  };

  const handleNewAnalysis = () => {
    if (isAnalyzing) return;
    resetWorkspace();
    if (currentUser) {
      navigate('/dashboard');
    } else if (!showDemoSandbox) {
      setShowDemoSandbox(true);
      navigate('/');
    }
  };

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/signout', { method: 'POST' });
    } catch {
      // proceed with client reset even if server call fails
    }
    clearInMemoryAuthToken();
    setCurrentUser(null);
    setUsage(null);
    setHistoryItems([]);
    resetWorkspace();
    setShowDemoSandbox(false);
    setAuthNotice('You have been signed out.');
    navigate('/signin');
  };

  const handleAuthSuccess = (user: PublicUser, nextUsage: UsageSummary) => {
    setCurrentUser(user);
    setUsage(nextUsage);
    setAuthNotice(null);
    setShowDemoSandbox(false);
    resetWorkspace();
    fetchHistory();
    const target =
      postAuthRoute === '/account' || postAuthRoute === '/pricing'
        ? postAuthRoute
        : '/dashboard';
    navigate(target);
  };

  const handleBriefChange = (nextBrief: ProjectBrief) => {
    setEditedBrief(nextBrief);
    setHasEdited(true);
    if (activeSavedId) {
      setHasUnsavedEdits(true);
      setSaveFeedback(null);
    }
  };

  const handleToggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
    setHasEdited(true);
    if (activeSavedId) {
      setHasUnsavedEdits(true);
      setSaveFeedback(null);
    }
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
    setHeaderCopyFeedback({ ok: result.success, text: result.message });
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

  const isProtectedRoute = route === '/dashboard' || route === '/account';
  const showWorkspace =
    Boolean(currentUser) && (route === '/dashboard' || route === '/');

  const renderWorkspace = (demoOnlyVisitor: boolean) => (
    <div className="space-y-8">
      {/* Workspace context bar */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#143D2B] tracking-tight">
            Turn vague client requests into structured project briefs
          </h1>
          <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
            {demoOnlyVisitor
              ? 'Demo Sandbox (Sample / Not Saved). Create a free account to save real Gemini analyses and manage project history.'
              : 'Paste a client email or inquiry below. Reqora AI classifies requirements, maps verbatim quotes, saves briefs to your account, and enforces your plan quota.'}
          </p>
        </div>

        {currentUser && usage && (
          <div className="bg-white border border-[#DFDAD0] rounded-lg px-4 py-3 text-xs space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-4">
              <span className="font-semibold text-[#143D2B]">
                {isUserProActive(currentUser) ? 'Pro Plan' : 'Free Plan'}
              </span>
              <span className="font-mono text-[#1E6F68] tabular-nums">
                {usage.isUnlimited
                  ? `${usage.used} used · Unlimited`
                  : `${usage.used} / ${usage.limit} used (${usage.billingMonth})`}
              </span>
            </div>
            <div className="text-[#526058] flex items-center justify-between gap-3">
              <span>{currentUser.email}</span>
              {!isUserProActive(currentUser) && (
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="font-semibold text-[#143D2B] hover:underline cursor-pointer"
                >
                  Upgrade
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {demoOnlyVisitor && (
        <div
          role="status"
          className="rounded-lg border border-[#D97706]/50 bg-[#FEF7E6] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#78350F]"
        >
          <span>
            <strong className="font-semibold">Demo Mode Sandbox (Not Saved): </strong>
            Demo runs stay in your browser session only. Sign in or create a free account to run live Gemini analyses and save project history.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPostAuthRoute('/dashboard');
                navigate('/signup');
              }}
              className="px-3 py-1.5 font-semibold text-white bg-[#143D2B] rounded-md cursor-pointer whitespace-nowrap"
            >
              Create free account
            </button>
            <button
              type="button"
              onClick={() => setShowDemoSandbox(false)}
              className="px-3 py-1.5 font-medium text-[#78350F] bg-white border border-[#E5C98B] rounded-md cursor-pointer whitespace-nowrap"
            >
              Exit demo
            </button>
          </div>
        </div>
      )}

      {/* Client Request Intake */}
      {!analysis && (
        <IntakeCard
          clientRequest={clientRequest}
          isAnalyzing={isAnalyzing}
          validationError={validationError}
          apiError={apiError}
          demoAvailable={demoAvailable}
          planLimitReached={planLimitReached}
          geminiConfigured={geminiConfigured}
          onChangeRequest={(val) => {
            setClientRequest(val);
            if (validationError && val.trim()) {
              setValidationError(null);
            }
            if (apiError || workflowFailure) {
              setApiError(null);
              setDemoAvailable(false);
              setPlanLimitReached(false);
              setWorkflowFailure(null);
            }
          }}
          onLoadExample={handleLoadExample}
          onAnalyze={demoOnlyVisitor ? handleRunDemoMode : handleAnalyzeRequest}
          onRunDemoMode={handleRunDemoMode}
          onUpgradePlan={() => navigate('/pricing')}
          onClear={() => {
            setClientRequest('');
            setValidationError(null);
            setApiError(null);
            setDemoAvailable(false);
            setPlanLimitReached(false);
            setWorkflowFailure(null);
          }}
        />
      )}

      {/* Saved History (Signed-in users only) */}
      {currentUser && (
        <HistorySidebar
          items={historyItems}
          activeId={activeSavedId}
          isLoading={historyLoading}
          error={historyError}
          onSelect={handleSelectSavedAnalysis}
          onDelete={handleDeleteSavedAnalysis}
          onRefresh={fetchHistory}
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
            isSavedAnalysis={Boolean(currentUser && activeSavedId && analysisSource === 'gemini')}
            isSavingEdits={isSavingEdits}
            hasUnsavedEdits={hasUnsavedEdits}
            saveFeedback={saveFeedback}
            onSaveEdits={handleSaveEdits}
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
                    ? 'Live Gemini analysis saved to your account. Review all brief items and quotes before sending to your client.'
                    : 'Demo mode sample output (local mock · not saved). Run live analysis in your workspace to persist briefs.'}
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
    </div>
  );

  const renderMainContent = () => {
    if (authLoading) {
      return (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#526058]">
          <Loader2 className="w-5 h-5 animate-spin text-[#143D2B]" aria-hidden="true" />
          <span>Checking session...</span>
        </div>
      );
    }

    if (route === '/pricing') {
      return (
        <PricingView
          user={currentUser}
          usage={usage}
          checkoutStatusNotice={checkoutNotice}
          onNavigateAuth={(mode) => {
            setPostAuthRoute('/pricing');
            navigate(mode === 'signup' ? '/signup' : '/signin');
          }}
          onNavigateDashboard={() => navigate('/dashboard')}
        />
      );
    }

    // Protected route enforcement
    if (isProtectedRoute && !currentUser) {
      return (
        <AuthView
          initialMode="signin"
          notice={
            authNotice ??
            'Sign in required: access to the saved workspace and account billing is protected.'
          }
          onSuccess={handleAuthSuccess}
          onSwitchMode={(mode) => {
            setPostAuthRoute(route);
            navigate(mode === 'signup' ? '/signup' : '/signin');
          }}
          onNavigatePricing={() => navigate('/pricing')}
          onOpenDemoSandbox={() => {
            setShowDemoSandbox(true);
            navigate('/');
          }}
        />
      );
    }

    if (route === '/signin' || route === '/signup') {
      if (currentUser) {
        return renderWorkspace(false);
      }
      return (
        <AuthView
          initialMode={route === '/signup' ? 'signup' : 'signin'}
          notice={authNotice}
          onSuccess={handleAuthSuccess}
          onSwitchMode={(mode) =>
            navigate(mode === 'signup' ? '/signup' : '/signin', { replace: true })
          }
          onNavigatePricing={() => navigate('/pricing')}
          onOpenDemoSandbox={() => {
            setShowDemoSandbox(true);
            navigate('/');
          }}
        />
      );
    }

    if (route === '/account' && currentUser && usage) {
      return (
        <AccountView
          user={currentUser}
          usage={usage}
          stripeConfigured={stripeConfigured}
          checkoutNotice={checkoutNotice}
          onRefreshAccount={refreshAccount}
          onSignOut={handleSignOut}
          onNavigatePricing={() => navigate('/pricing')}
          onNavigateDashboard={() => navigate('/dashboard')}
        />
      );
    }

    if (showWorkspace) {
      return renderWorkspace(false);
    }

    if (!currentUser && showDemoSandbox) {
      return renderWorkspace(true);
    }

    // Public Landing Entry (unauthenticated)
    return (
      <div className="space-y-10 py-4">
        <section className="bg-white border border-[#DFDAD0] rounded-lg p-6 sm:p-10 space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold text-[#1E6F68]">
              Evidence-backed requirement intelligence for product & agency teams
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#143D2B] tracking-tight">
              Turn vague client requests into confirmed project briefs
            </h1>
            <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
              Paste raw client messages and extract Confirmed, Unclear, and Missing requirements backed by verbatim source quotes—complete with editable project briefs, deliverables checklists, and printable/PDF client reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPostAuthRoute('/dashboard');
                navigate('/signup');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Create free account
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPostAuthRoute('/dashboard');
                navigate('/signin');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={() => setShowDemoSandbox(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium text-[#78350F] bg-[#FEF7E6] hover:bg-[#FDE68A] border border-[#E5C98B] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Try Demo Mode (Not Saved)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-[#EAE5DC] text-xs text-[#435149]">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#143D2B]">01. Verbatim Evidence</h2>
              <p className="leading-relaxed">
                Confirmed and unclear items require exact substring quotes from the original request—missing items never fabricate assumptions.
              </p>
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#143D2B]">02. Private Saved History</h2>
              <p className="leading-relaxed">
                Every signed-in user gets an isolated database workspace to store analyses, edit brief scope, and track checklist sign-off.
              </p>
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#143D2B]">03. Free & Pro Plans</h2>
              <p className="leading-relaxed">
                Start free with 3 live Gemini analyses per month or upgrade to Pro ($19/month) via Stripe Checkout for unlimited client scoping.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#17231D] flex flex-col print:bg-white">
      {/* Top Bar Contract: Brand wordmark — Nav links — Primary action */}
      <header className="bg-[#143D2B] text-[#FAF7F0] border-b border-[#0E2C1F] print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => navigate(currentUser ? '/dashboard' : '/')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reqora AI
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#CBE4DA] overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  setPostAuthRoute('/dashboard');
                  setAuthNotice('Sign in to access your protected workspace.');
                  navigate('/signin');
                } else {
                  navigate('/dashboard');
                }
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === '/dashboard' || (currentUser && route === '/')
                  ? 'text-white underline underline-offset-4'
                  : ''
              }`}
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={() => navigate('/pricing')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === '/pricing' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              Pricing
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => navigate('/account')}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === '/account' ? 'text-white underline underline-offset-4' : ''
                }`}
              >
                Account
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={handleNewAnalysis}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#FAF7F0] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                New analysis
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPostAuthRoute('/dashboard');
                  navigate(route === '/signin' ? '/signup' : '/signin');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#143D2B] bg-[#FAF7F0] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {route === '/signin' ? 'Create account' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 print:hidden">
        {renderMainContent()}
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
