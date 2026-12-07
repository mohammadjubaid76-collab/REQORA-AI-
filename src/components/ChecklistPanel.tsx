import { Check } from 'lucide-react';
import { ChecklistItem } from '../types/reqora';
import { ChecklistStatusBadge } from './StatusLabel';

interface ChecklistPanelProps {
  checklist: ChecklistItem[];
  onToggleItem: (id: string) => void;
}

export function ChecklistPanel({ checklist, onToggleItem }: ChecklistPanelProps) {
  const completedCount = checklist.filter((c) => c.completed).length;

  return (
    <section
      aria-labelledby="checklist-heading"
      className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-[#EAE5DC] bg-[#FCFBF7] flex items-center justify-between gap-4">
        <div>
          <h2 id="checklist-heading" className="text-base font-semibold text-[#143D2B]">
            Deliverables Checklist
          </h2>
          <p className="text-xs text-[#526058] mt-0.5">
            Mark deliverables complete as you verify requirements with the client.
          </p>
        </div>
        <span className="text-xs font-mono text-[#526058] tabular-nums shrink-0">
          {completedCount} / {checklist.length} completed
        </span>
      </div>

      {checklist.length === 0 ? (
        <div className="p-6 text-sm text-[#526058]">No deliverables listed.</div>
      ) : (
        <div className="divide-y divide-[#EAE5DC]">
          {checklist.map((item) => (
            <label
              key={item.id}
              className="p-5 sm:px-6 flex items-start justify-between gap-4 hover:bg-[#FCFBF7]/80 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3.5 flex-1">
                <div className="relative flex items-center justify-center mt-0.5 shrink-0">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggleItem(item.id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#143D2B] ${
                      item.completed
                        ? 'bg-[#143D2B] border-[#143D2B] text-white'
                        : 'bg-white border-[#C7C0B2] peer-hover:border-[#143D2B]'
                    }`}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </span>
                </div>

                <div className="space-y-1 flex-1">
                  <div
                    className={`text-sm font-medium leading-snug ${
                      item.completed ? 'line-through text-[#86918B]' : 'text-[#17231D]'
                    }`}
                  >
                    {item.text}
                  </div>
                  {item.evidence ? (
                    <p className="text-xs text-[#526058] italic">
                      Evidence: "{item.evidence}"
                    </p>
                  ) : (
                    <p className="text-xs text-[#6B7770]">
                      No evidence found in the client request.
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 pt-0.5">
                <ChecklistStatusBadge status={item.status} />
              </div>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
