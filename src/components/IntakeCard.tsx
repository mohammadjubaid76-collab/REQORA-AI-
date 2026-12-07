import { AlertCircle, AlertTriangle, ArrowRight, FileText, Loader2, Play, RotateCcw } from 'lucide-react';
import { MAX_CLIENT_REQUEST_LENGTH } from '../lib/schemas';

interface IntakeCardProps {
  clientRequest: string;
  isAnalyzing: boolean;
  validationError: string | null;
  apiError: string | null;
  demoAvailable: boolean;
  planLimitReached?: boolean;
  geminiConfigured: boolean | null;
  onChangeRequest: (val: string) => void;
  onLoadExample: () => void;
  onAnalyze: () => void;
  onRunDemoMode: () => void;
  onUpgradePlan?: () => void;
  onClear: () => void;
}

export function IntakeCard({
  clientRequest,
  isAnalyzing,
  validationError,
  apiError,
  demoAvailable,
  planLimitReached = false,
  geminiConfigured,
  onChangeRequest,
  onLoadExample,
  onAnalyze,
  onRunDemoMode,
  onUpgradePlan,
  onClear,
}: IntakeCardProps) {
  const charCount = clientRequest.length;
  const isOverLimit = charCount > MAX_CLIENT_REQUEST_LENGTH;

  return (
    <section aria-labelledby="intake-heading">
      <div className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="intake-heading" className="text-base font-semibold text-[#143D2B]">
              Client Request Intake
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">
              Enter a raw client message below to extract confirmed facts, ambiguities, and missing details.
            </p>
          </div>

          <button
            type="button"
            onClick={onLoadExample}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5 text-[#1E6F68]" aria-hidden="true" />
            Load example
          </button>
        </div>

        <div className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="client-request-input" className="text-sm font-semibold text-[#17231D]">
              Paste the client’s request
            </label>
            <span
              className={`text-xs font-mono tabular-nums ${
                isOverLimit ? 'text-[#B91C1C] font-semibold' : 'text-[#526058]'
              }`}
            >
              {charCount.toLocaleString()} / {MAX_CLIENT_REQUEST_LENGTH.toLocaleString()} characters
            </span>
          </div>

          <textarea
            id="client-request-input"
            value={clientRequest}
            onChange={(e) => onChangeRequest(e.target.value)}
            rows={7}
            disabled={isAnalyzing}
            aria-invalid={Boolean(validationError || isOverLimit)}
            aria-describedby={validationError ? 'client-request-error' : undefined}
            placeholder="Paste an email, message, or discovery note from your client..."
            className={`w-full rounded-md border px-4 py-3 text-sm text-[#17231D] placeholder:text-[#86918B] bg-[#FFFDF9] focus:outline-none focus:ring-2 leading-relaxed transition-colors disabled:opacity-60 ${
              validationError || isOverLimit
                ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/15'
                : 'border-[#D4CEC1] focus:border-[#143D2B] focus:ring-[#143D2B]/15'
            }`}
          />

          {validationError && (
            <p
              id="client-request-error"
              role="alert"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {validationError}
            </p>
          )}

          {geminiConfigured === false && !apiError && (
            <div
              role="status"
              className="rounded-md border border-[#E5C98B] bg-[#FEF7E6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-2.5 text-xs text-[#78350F]">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#78350F]">GEMINI_API_KEY not detected on server</p>
                  <p className="mt-0.5 leading-relaxed">
                    Add <code className="font-mono">GEMINI_API_KEY</code> to <code className="font-mono">.env.local</code> and restart the server for live Gemini analysis, or explore the full workflow using local Demo Mode.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onRunDemoMode}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#143D2B] bg-white hover:bg-[#F3EFE4] border border-[#D97706]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Run demo analysis (local mock)
              </button>
            </div>
          )}

          {apiError && (
            <div
              role="alert"
              className="rounded-md border border-[#E6B8B3] bg-[#FDF4F3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-2.5 text-xs text-[#7F2318]">
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#7F2318]">Unable to run live Gemini analysis</p>
                  <p className="mt-0.5 leading-relaxed">{apiError}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {planLimitReached && onUpgradePlan ? (
                  <button
                    type="button"
                    onClick={onUpgradePlan}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Upgrade to Pro
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={isAnalyzing || isOverLimit}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </button>
                )}

                {demoAvailable && (
                  <button
                    type="button"
                    onClick={onRunDemoMode}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#143D2B] bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#D97706]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Run demo analysis (local mock)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FCFBF7] border-t border-[#EAE5DC] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClear}
            disabled={isAnalyzing || !clientRequest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#3A4740] bg-white hover:bg-[#F5F1E8] border border-[#D4CEC1] rounded-md disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing || isOverLimit}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md disabled:opacity-60 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143D2B]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Analyzing request...
              </>
            ) : (
              <>
                Analyze request
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
