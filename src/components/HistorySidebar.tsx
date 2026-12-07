import { useMemo, useState } from 'react';
import { Clock, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { SavedAnalysisSummary } from '../types/reqora';

interface HistorySidebarProps {
  items: SavedAnalysisSummary[];
  activeId: string | null;
  isLoading: boolean;
  error: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRefresh: () => void;
}

export function HistorySidebar({
  items,
  activeId,
  isLoading,
  error,
  onSelect,
  onDelete,
  onRefresh,
}: HistorySidebarProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.projectTitle.toLowerCase().includes(q) ||
        item.requestExcerpt.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <section
      aria-labelledby="saved-history-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="saved-history-heading" className="text-sm font-semibold text-[#143D2B]">
            Saved Analysis History
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Private to your account · Only live Gemini analyses are saved here
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#7B867F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter history..."
              aria-label="Filter saved analyses"
              className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#D4CEC1] bg-white text-[#17231D] placeholder:text-[#86918B] focus:border-[#143D2B] focus:outline-none w-44 sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh saved history"
            className="p-1.5 text-[#526058] hover:text-[#143D2B] border border-[#D4CEC1] bg-white rounded-md cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-4">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-md border border-[#EAE5DC] bg-[#FAF7F0] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-md border border-[#E6B8B3] bg-[#FDF4F3] p-3 flex items-center justify-between gap-3 text-xs text-[#7F2318]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1 font-semibold bg-white border border-[#E6B8B3] rounded cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#526058] space-y-1">
            <Clock className="w-4 h-4 mx-auto text-[#86918B]" aria-hidden="true" />
            <p className="font-medium text-[#17231D]">
              {items.length === 0
                ? 'No saved live analyses yet'
                : 'No saved analyses match your search'}
            </p>
            <p>
              {items.length === 0
                ? 'Run "Analyze request" above to generate and save a live Gemini project brief.'
                : 'Try clearing your filter query.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((item) => {
              const isSelected = item.id === activeId;
              return (
                <div
                  key={item.id}
                  className={`rounded-md border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                    isSelected
                      ? 'border-[#143D2B] bg-[#F4F8F6]'
                      : 'border-[#E4DFD3] bg-[#FFFDF9] hover:border-[#B7C7BE]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="text-left space-y-1 cursor-pointer min-w-0"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#143D2B] truncate">
                        {item.projectTitle}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#1E6F68] tabular-nums shrink-0">
                        {item.readinessScore}/100
                      </span>
                    </div>
                    <p className="text-[11px] text-[#526058] line-clamp-2 leading-relaxed">
                      {item.requestExcerpt}
                    </p>
                  </button>

                  <div className="pt-2 border-t border-[#EAE5DC] flex items-center justify-between gap-2 text-[11px] text-[#6B7770]">
                    <span className="font-mono tabular-nums">
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete ${item.projectTitle}`}
                      className="inline-flex items-center gap-1 text-[#7B867F] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
