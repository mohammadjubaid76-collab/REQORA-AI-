import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Braces,
  CheckCircle2,
  ClipboardList,
  Copy,
  Cpu,
  Edit3,
  FileText,
  LayoutTemplate,
  ListFilter,
  Loader2,
  LucideIcon,
  Play,
  RotateCcw,
  Server,
  ShieldCheck,
  SkipForward,
} from 'lucide-react';

export type WorkflowStepStatus = 'pending' | 'active' | 'completed' | 'failed' | 'skipped';

export interface WorkflowFailure {
  stepNumber: number;
  message: string;
  demoAvailable: boolean;
}

export interface SystemWorkflowProps {
  phase: 'idle' | 'analyzing' | 'completed' | 'demo' | 'error';
  hasValidInput: boolean;
  hasEdited: boolean;
  hasExportedOrCopied: boolean;
  failure: WorkflowFailure | null;
  onRetry?: () => void;
  onRunDemoMode?: () => void;
}

export interface WorkflowStepDefinition {
  stepNumber: string;
  order: number;
  title: string;
  icon: LucideIcon;
}

export interface ResolvedWorkflowStep extends WorkflowStepDefinition {
  status: WorkflowStepStatus;
  detail: string;
  isSpinning?: boolean;
}

export const SYSTEM_WORKFLOW_STEPS: WorkflowStepDefinition[] = [
  {
    stepNumber: '01',
    order: 1,
    title: 'User Input',
    icon: FileText,
  },
  {
    stepNumber: '02',
    order: 2,
    title: 'React/Vite Frontend',
    icon: LayoutTemplate,
  },
  {
    stepNumber: '03',
    order: 3,
    title: 'Backend API',
    icon: Server,
  },
  {
    stepNumber: '04',
    order: 4,
    title: 'Gemini AI Analysis Engine',
    icon: Cpu,
  },
  {
    stepNumber: '05',
    order: 5,
    title: 'Requirement Extraction & Classification',
    icon: ListFilter,
  },
  {
    stepNumber: '06',
    order: 6,
    title: 'Evidence Mapping & Validation',
    icon: ShieldCheck,
  },
  {
    stepNumber: '07',
    order: 7,
    title: 'Structured JSON Output',
    icon: Braces,
  },
  {
    stepNumber: '08',
    order: 8,
    title: 'Brief Generator & Checklist',
    icon: ClipboardList,
  },
  {
    stepNumber: '09',
    order: 9,
    title: 'Editable Dashboard',
    icon: Edit3,
  },
  {
    stepNumber: '10',
    order: 10,
    title: 'Copy/Export',
    icon: Copy,
  },
];

function resolveWorkflowSteps({
  phase,
  hasValidInput,
  hasEdited,
  hasExportedOrCopied,
  failure,
}: Omit<SystemWorkflowProps, 'onRetry' | 'onRunDemoMode'>): ResolvedWorkflowStep[] {
  return SYSTEM_WORKFLOW_STEPS.map((step): ResolvedWorkflowStep => {
    const n = step.order;

    if (phase === 'error' && failure) {
      if (n < failure.stepNumber) {
        return { ...step, status: 'completed', detail: 'Completed' };
      }
      if (n === failure.stepNumber) {
        return { ...step, status: 'failed', detail: 'Failed here' };
      }
      return { ...step, status: 'pending', detail: 'Halted' };
    }

    if (phase === 'analyzing') {
      if (n === 1) {
        return { ...step, status: 'completed', detail: 'Input validated' };
      }
      if (n === 2) {
        return { ...step, status: 'completed', detail: 'POST /api/analyze sent' };
      }
      if (n === 3) {
        return {
          ...step,
          status: 'active',
          detail: 'Awaiting server response',
          isSpinning: true,
        };
      }
      if (n >= 4 && n <= 7) {
        return { ...step, status: 'pending', detail: 'Server pipeline stage' };
      }
      return { ...step, status: 'pending', detail: 'Waiting for JSON' };
    }

    if (phase === 'completed') {
      if (n === 9) {
        return {
          ...step,
          status: 'completed',
          detail: hasEdited ? 'Edited in dashboard' : 'Interactive',
        };
      }
      if (n === 10) {
        return {
          ...step,
          status: hasExportedOrCopied ? 'completed' : 'active',
          detail: hasExportedOrCopied ? 'Copied or exported' : 'Ready to copy / export',
        };
      }
      return { ...step, status: 'completed', detail: 'Verified' };
    }

    if (phase === 'demo') {
      if (n === 1) {
        return { ...step, status: 'completed', detail: 'Input loaded' };
      }
      if (n === 2) {
        return { ...step, status: 'completed', detail: 'Local mock runner' };
      }
      if (n >= 3 && n <= 7) {
        return { ...step, status: 'skipped', detail: 'Bypassed (Demo Mode)' };
      }
      if (n === 8) {
        return { ...step, status: 'completed', detail: 'Sample brief built' };
      }
      if (n === 9) {
        return {
          ...step,
          status: 'completed',
          detail: hasEdited ? 'Edited in dashboard' : 'Interactive (Mock)',
        };
      }
      return {
        ...step,
        status: hasExportedOrCopied ? 'completed' : 'active',
        detail: hasExportedOrCopied ? 'Copied or exported' : 'Ready to copy / export',
      };
    }

    // Idle
    if (n === 1) {
      return hasValidInput
        ? { ...step, status: 'completed', detail: 'Input ready' }
        : { ...step, status: 'active', detail: 'Waiting for request' };
    }
    return { ...step, status: 'pending', detail: 'Pending' };
  });
}

function getCardStyles(status: WorkflowStepStatus) {
  switch (status) {
    case 'completed':
      return {
        card: 'bg-[#163D2C] border-[#2FA37C]',
        stepLabel: 'text-[#5EEAD4]',
        statusText: 'text-[#86EFAC]',
        icon: 'text-[#5EEAD4]',
      };
    case 'active':
      return {
        card: 'bg-[#1A4A35] border-[#5EEAD4] ring-1 ring-[#5EEAD4]/40',
        stepLabel: 'text-[#99F6E4]',
        statusText: 'text-[#99F6E4]',
        icon: 'text-[#99F6E4]',
      };
    case 'failed':
      return {
        card: 'bg-[#3B1818] border-[#EF4444] ring-1 ring-[#EF4444]/40',
        stepLabel: 'text-[#FCA5A5]',
        statusText: 'text-[#FCA5A5]',
        icon: 'text-[#FCA5A5]',
      };
    case 'skipped':
      return {
        card: 'bg-[#123023] border-dashed border-[#3B6B58] opacity-85',
        stepLabel: 'text-[#8BB7A7]',
        statusText: 'text-[#FCD34D]',
        icon: 'text-[#8BB7A7]',
      };
    default:
      return {
        card: 'bg-[#143526] border-[#254F3C]',
        stepLabel: 'text-[#7ADAC9]/80',
        statusText: 'text-[#9CC0B1]',
        icon: 'text-[#7ADAC9]/75',
      };
  }
}

function StatusIndicator({ step }: { step: ResolvedWorkflowStep }) {
  const styles = getCardStyles(step.status);

  if (step.status === 'completed') {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${styles.statusText}`}>
        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{step.detail}</span>
      </span>
    );
  }

  if (step.status === 'active') {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${styles.statusText}`}>
        {step.isSpinning ? (
          <Loader2 className="w-3 h-3 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{step.detail}</span>
      </span>
    );
  }

  if (step.status === 'failed') {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${styles.statusText}`}>
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{step.detail}</span>
      </span>
    );
  }

  if (step.status === 'skipped') {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${styles.statusText}`}>
        <SkipForward className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{step.detail}</span>
      </span>
    );
  }

  return <span className={`text-[11px] ${styles.statusText} truncate`}>{step.detail}</span>;
}

function WorkflowStepCard({ step }: { step: ResolvedWorkflowStep }) {
  const Icon = step.icon;
  const styles = getCardStyles(step.status);

  return (
    <div
      aria-current={step.status === 'active' ? 'step' : undefined}
      className={`h-full min-h-[128px] border rounded-lg p-4 flex flex-col justify-between gap-2.5 transition-colors min-w-0 ${styles.card}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`font-mono text-xs font-semibold tabular-nums tracking-wide ${styles.stepLabel}`}>
          Step {step.stepNumber}
        </span>
        <Icon className={`w-4 h-4 shrink-0 ${styles.icon}`} aria-hidden="true" />
      </div>

      <h3 className="text-sm font-semibold text-[#FAF7F0] leading-snug break-words">
        {step.title}
      </h3>

      <div className="pt-1 border-t border-white/10 min-w-0">
        <StatusIndicator step={step} />
      </div>
    </div>
  );
}

function DesktopWorkflowRow({
  steps,
  startIndex,
  rowLabel,
}: {
  steps: ResolvedWorkflowStep[];
  startIndex: number;
  rowLabel: string;
}) {
  return (
    <ol
      start={startIndex}
      aria-label={rowLabel}
      className="grid grid-cols-5 gap-4 items-stretch list-none p-0 m-0"
    >
      {steps.map((step, idx) => {
        const isLastInRow = idx === steps.length - 1;
        const connectorColor =
          step.status === 'completed'
            ? 'border-[#2FA37C]'
            : step.status === 'failed'
              ? 'border-[#EF4444]/70'
              : 'border-[#469A8A]/70';

        return (
          <li key={step.stepNumber} className="relative flex items-stretch min-w-0">
            <div className="w-full">
              <WorkflowStepCard step={step} />
            </div>

            {!isLastInRow && (
              <div
                aria-hidden="true"
                className="flex items-center justify-center absolute -right-4 top-1/2 -translate-y-1/2 w-4 z-10 pointer-events-none"
              >
                <span className={`w-full border-t border-dashed ${connectorColor}`} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function SystemWorkflow({
  phase,
  hasValidInput,
  hasEdited,
  hasExportedOrCopied,
  failure,
  onRetry,
  onRunDemoMode,
}: SystemWorkflowProps) {
  const resolvedSteps = resolveWorkflowSteps({
    phase,
    hasValidInput,
    hasEdited,
    hasExportedOrCopied,
    failure,
  });

  const firstRow = resolvedSteps.slice(0, 5);
  const secondRow = resolvedSteps.slice(5, 10);
  const failedStepDef = failure
    ? SYSTEM_WORKFLOW_STEPS.find((s) => s.order === failure.stepNumber)
    : null;

  const statusSummary = (() => {
    if (phase === 'error' && failedStepDef) {
      return `Failed at Step ${failedStepDef.stepNumber} · ${failedStepDef.title}`;
    }
    if (phase === 'analyzing') {
      return 'Running live analysis · Awaiting /api/analyze';
    }
    if (phase === 'completed') {
      return 'Live Gemini Pipeline · Complete';
    }
    if (phase === 'demo') {
      return 'Demo Mode (Local Mock) · Steps 03–07 bypassed';
    }
    return '10 stages · Ready';
  })();

  return (
    <section
      aria-labelledby="system-workflow-heading"
      className="bg-[#0F2C1F] border border-[#23523D] rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#23523D] pb-4">
        <div className="space-y-1">
          <h2
            id="system-workflow-heading"
            className="text-lg font-semibold text-[#FAF7F0] tracking-tight"
          >
            System Workflow
          </h2>
          <p className="text-xs text-[#B7D5C9] max-w-2xl leading-relaxed">
            Live end-to-end pipeline tracking real frontend validation, Express API calls, Gemini analysis, verification, and dashboard output.
          </p>
        </div>

        <span
          className={`font-mono text-xs tabular-nums whitespace-nowrap shrink-0 ${
            phase === 'error'
              ? 'text-[#FCA5A5]'
              : phase === 'demo'
                ? 'text-[#FCD34D]'
                : 'text-[#5EEAD4]'
          }`}
        >
          {statusSummary}
        </span>
      </div>

      {phase === 'error' && failure && failedStepDef && (
        <div
          role="alert"
          className="rounded-lg border border-[#EF4444]/60 bg-[#3B1818] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#FEE2E2]">
            <AlertTriangle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">
                Pipeline stopped at Step {failedStepDef.stepNumber}: {failedStepDef.title}
              </p>
              <p className="mt-0.5 text-[#FECACA] leading-relaxed">{failure.message}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2C1F] bg-[#FAF7F0] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </button>
            )}
            {failure.demoAvailable && onRunDemoMode && (
              <button
                type="button"
                onClick={onRunDemoMode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#143D2B] bg-[#FEF3C7] hover:bg-[#FDE68A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Run Demo Mode
              </button>
            )}
          </div>
        </div>
      )}

      {/* Desktop: Connected 2-row sequence (01–05 then 06–10) */}
      <div className="hidden lg:block space-y-3">
        <DesktopWorkflowRow
          steps={firstRow}
          startIndex={1}
          rowLabel="Workflow stages 1 to 5"
        />

        {/* Row 1 -> Row 2 directional connector */}
        <div aria-hidden="true" className="flex items-center justify-between px-6 py-1">
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#7ADAC9]">
            <ArrowDown className="w-3.5 h-3.5 text-[#5EEAD4]" />
            <span>Continues to Step 06</span>
          </div>
          <div className="flex-1 mx-4 border-t border-dashed border-[#347568]" />
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#7ADAC9]">
            <span>Step 05</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#5EEAD4]" />
            <span>Step 06</span>
          </div>
        </div>

        <DesktopWorkflowRow
          steps={secondRow}
          startIndex={6}
          rowLabel="Workflow stages 6 to 10"
        />
      </div>

      {/* Tablet: 2-column responsive grid */}
      <ol className="hidden sm:grid lg:hidden grid-cols-2 gap-4 list-none p-0 m-0">
        {resolvedSteps.map((step) => (
          <li key={step.stepNumber} className="min-w-0">
            <WorkflowStepCard step={step} />
          </li>
        ))}
      </ol>

      {/* Mobile: Stacked vertical sequence with dotted connection lines */}
      <ol className="sm:hidden flex flex-col list-none p-0 m-0">
        {resolvedSteps.map((step, idx) => {
          const isLast = idx === resolvedSteps.length - 1;
          return (
            <li key={step.stepNumber} className="flex flex-col">
              <WorkflowStepCard step={step} />
              {!isLast && (
                <div aria-hidden="true" className="flex justify-center py-1">
                  <div className="h-5 border-l-2 border-dashed border-[#469A8A]" />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
