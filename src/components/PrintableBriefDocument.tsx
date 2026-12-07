import { AnalysisResult, ChecklistItem, PriorityLevel, ProjectBrief } from '../types/reqora';

interface PrintableBriefDocumentProps {
  analysis: AnalysisResult;
  analysisSource: 'gemini' | 'demo';
  brief: ProjectBrief;
  checklist: ChecklistItem[];
}

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function statusLabel(status: 'confirmed' | 'unclear' | 'missing'): string {
  switch (status) {
    case 'confirmed':
      return 'Confirmed';
    case 'unclear':
      return 'Unclear';
    case 'missing':
      return 'Missing';
  }
}

export function PrintableBriefDocument({
  analysis,
  analysisSource,
  brief,
  checklist,
}: PrintableBriefDocumentProps) {
  const sortedQuestions = [...analysis.questions].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );

  return (
    <article
      aria-label="Printable Project Brief"
      className="hidden print:block bg-white text-[#17231D] text-sm leading-relaxed space-y-6"
    >
      {/* Print Document Header */}
      <header className="border-b-2 border-[#143D2B] pb-4 space-y-2 print-avoid-break">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-xs font-semibold text-[#143D2B] uppercase tracking-wider">
            Reqora AI · Project Brief
          </span>
          <span className="text-xs font-mono text-[#526058]">
            {analysisSource === 'gemini'
              ? 'Verified Gemini Analysis'
              : 'Demo Mode (Local Mock Data)'}
          </span>
        </div>

        <h1 className="text-2xl font-bold text-[#143D2B] tracking-tight">
          {analysis.projectTitle}
        </h1>

        <p className="text-xs text-[#313E37]">{analysis.projectSummary}</p>

        <div className="pt-1 flex flex-wrap items-center gap-4 text-xs">
          <span>
            <strong>Readiness Score:</strong>{' '}
            <span className="font-mono tabular-nums">
              {analysis.readiness.score}/100
            </span>{' '}
            ({analysis.readiness.label})
          </span>
          <span className="text-[#526058]">·</span>
          <span className="text-[#435149]">{analysis.readiness.explanation}</span>
        </div>
      </header>

      {/* Brief Sections */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-[#143D2B] border-b border-[#D4CEC1] pb-1 print-heading">
          1. Project Brief
        </h2>

        <div className="space-y-1 print-avoid-break">
          <h3 className="text-xs font-semibold text-[#143D2B]">Objective</h3>
          <p className="text-xs text-[#17231D]">{brief.objective || 'To be confirmed'}</p>
        </div>

        <div className="grid grid-cols-2 gap-5">
          <div className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-semibold text-[#143D2B]">
              Confirmed Scope ({brief.confirmedScope.length})
            </h3>
            {brief.confirmedScope.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {brief.confirmedScope.map((item, idx) => (
                  <li key={`scope-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#526058]">To be confirmed</p>
            )}
          </div>

          <div className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-semibold text-[#143D2B]">
              Deliverables ({brief.deliverables.length})
            </h3>
            {brief.deliverables.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {brief.deliverables.map((item, idx) => (
                  <li key={`deliv-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#526058]">To be confirmed</p>
            )}
          </div>

          <div className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-semibold text-[#143D2B]">
              Constraints ({brief.constraints.length})
            </h3>
            {brief.constraints.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {brief.constraints.map((item, idx) => (
                  <li key={`const-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#526058]">None confirmed</p>
            )}
          </div>

          <div className="space-y-1.5 print-avoid-break">
            <h3 className="text-xs font-semibold text-[#B45309]">
              To Be Confirmed ({brief.toBeConfirmed.length})
            </h3>
            {brief.toBeConfirmed.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {brief.toBeConfirmed.map((item, idx) => (
                  <li key={`tbc-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#526058]">All items confirmed</p>
            )}
          </div>
        </div>
      </section>

      {/* Requirements & Evidence */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#143D2B] border-b border-[#D4CEC1] pb-1 print-heading">
          2. Requirements, Classifications &amp; Evidence ({analysis.requirements.length})
        </h2>

        <div className="space-y-2.5">
          {analysis.requirements.map((req) => (
            <div
              key={req.id}
              className="border border-[#D4CEC1] rounded p-3 space-y-1 print-avoid-break"
            >
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-[#143D2B]">
                  {req.id} · {req.category}
                </span>
                <span className="font-mono text-[11px]">
                  {statusLabel(req.status)} · {req.priority} priority
                </span>
              </div>
              <p className="text-xs font-semibold text-[#17231D]">{req.text}</p>
              <p className="text-[11px] text-[#435149]">{req.explanation}</p>
              {req.evidence ? (
                <p className="text-[11px] italic text-[#23312A] bg-[#FAF7F0] border border-[#E4DFD3] px-2 py-1 rounded">
                  Evidence: "{req.evidence}"
                </p>
              ) : (
                <p className="text-[11px] text-[#9F2D20]">
                  Evidence: None found in client request.
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Deliverables Checklist */}
      <section className="space-y-2.5">
        <h2 className="text-base font-bold text-[#143D2B] border-b border-[#D4CEC1] pb-1 print-heading">
          3. Deliverables Checklist ({checklist.length})
        </h2>

        {checklist.length > 0 ? (
          <ul className="space-y-1.5 text-xs">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="border-b border-[#EAE5DC] pb-1.5 print-avoid-break"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span>
                    <span className="font-mono mr-2">[{item.completed ? 'x' : ' '}]</span>
                    <span className="font-medium">{item.text}</span>
                  </span>
                  <span className="text-[11px] text-[#526058] shrink-0">
                    {item.status === 'confirmed' ? 'Confirmed' : 'To confirm'}
                  </span>
                </div>
                {item.evidence && (
                  <p className="text-[11px] italic text-[#526058] pl-6">
                    Evidence: "{item.evidence}"
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[#526058]">No deliverables listed.</p>
        )}
      </section>

      {/* Client Clarification Questions */}
      <section className="space-y-2.5">
        <h2 className="text-base font-bold text-[#143D2B] border-b border-[#D4CEC1] pb-1 print-heading">
          4. Prioritized Clarification Questions ({sortedQuestions.length})
        </h2>

        {sortedQuestions.length > 0 ? (
          <ol className="space-y-2 text-xs list-decimal pl-4">
            {sortedQuestions.map((q) => (
              <li key={q.id} className="space-y-0.5 print-avoid-break">
                <p className="font-semibold text-[#17231D]">
                  <span className="font-mono uppercase text-[11px] mr-1.5">
                    [{q.priority}]
                  </span>
                  {q.question}
                </p>
                <p className="text-[11px] text-[#435149]">
                  Why it matters: {q.reason}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-[#526058]">No clarification questions generated.</p>
        )}
      </section>
    </article>
  );
}
