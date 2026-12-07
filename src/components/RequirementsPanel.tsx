import { useMemo, useState } from 'react';
import { RequirementItem, RequirementStatus } from '../types/reqora';
import { PriorityBadge, RequirementStatusBadge } from './StatusLabel';

interface RequirementsPanelProps {
  requirements: RequirementItem[];
}

const FILTER_OPTIONS: Array<{ key: 'all' | RequirementStatus; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'unclear', label: 'Unclear' },
  { key: 'missing', label: 'Missing' },
];

export function RequirementsPanel({ requirements }: RequirementsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | RequirementStatus>('all');

  const counts = useMemo(
    () => ({
      all: requirements.length,
      confirmed: requirements.filter((r) => r.status === 'confirmed').length,
      unclear: requirements.filter((r) => r.status === 'unclear').length,
      missing: requirements.filter((r) => r.status === 'missing').length,
    }),
    [requirements]
  );

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return requirements;
    return requirements.filter((r) => r.status === statusFilter);
  }, [requirements, statusFilter]);

  return (
    <section
      aria-labelledby="requirements-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 id="requirements-heading" className="text-base font-semibold text-[#143D2B]">
            Requirement Classification ({filtered.length} of {requirements.length})
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Each finding is linked to an exact phrase from the client request when evidence exists.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#EDE8DC] rounded-md"
          role="group"
          aria-label="Filter requirements by status"
        >
          {FILTER_OPTIONS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#143D2B] ${
                  active
                    ? 'bg-white text-[#143D2B] shadow-xs'
                    : 'text-[#435149] hover:text-[#143D2B]'
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#526058]">
          No requirements match this filter.
        </div>
      ) : (
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="border border-[#DFDAD0] bg-[#FFFDF9] rounded-lg p-5 flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[#526058]">
                    <span className="font-mono font-medium text-[#143D2B] tabular-nums">
                      {req.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#3A4740]">{req.category}</span>
                  </div>
                  <RequirementStatusBadge status={req.status} />
                </div>

                <h3 className="text-sm font-semibold text-[#17231D] leading-snug">{req.text}</h3>

                <p className="text-xs text-[#435149] leading-relaxed">{req.explanation}</p>
              </div>

              <div className="pt-3 border-t border-[#EAE5DC] space-y-2">
                {req.evidence ? (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-[#526058]">
                      Evidence quote
                    </div>
                    <blockquote className="rounded border border-[#E4DFD3] bg-[#FAF7F0] px-3 py-2 text-xs text-[#23312A] italic leading-relaxed">
                      "{req.evidence}"
                    </blockquote>
                  </div>
                ) : (
                  <p className="text-xs text-[#9F2D20] font-medium">
                    No evidence was found in the client request.
                  </p>
                )}

                <div className="flex justify-end">
                  <PriorityBadge priority={req.priority} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
