import { CheckSquare, FileCheck2, HelpCircle, Quote } from 'lucide-react';

export function EmptyWorkspaceState() {
  const deliverables = [
    {
      icon: Quote,
      title: 'Evidence-backed requirements',
      description:
        'Every requirement is classified as Confirmed, Unclear, or Missing and linked to exact quotes from the client request when present.',
    },
    {
      icon: FileCheck2,
      title: 'Confirmed-only project brief',
      description:
        'An editable draft brief containing only confirmed scope and deliverables—never inventing deadlines, page counts, or budgets.',
    },
    {
      icon: CheckSquare,
      title: 'Deliverables checklist',
      description:
        'Track confirmed deliverables separately from open items that still need client sign-off.',
    },
    {
      icon: HelpCircle,
      title: 'Prioritized client questions',
      description:
        'Ready-to-copy clarification questions ranked by priority so you can resolve gaps before quoting.',
    },
  ];

  return (
    <section aria-labelledby="empty-state-heading" className="space-y-4 pt-2">
      <div>
        <h2 id="empty-state-heading" className="text-sm font-semibold text-[#143D2B]">
          What you will receive after analysis
        </h2>
        <p className="text-xs text-[#526058] mt-0.5">
          Paste any client request above—or click “Load example”—then run “Analyze request” to generate these four outputs.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {deliverables.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white border border-[#DFDAD0] rounded-lg p-5 flex items-start gap-3.5"
            >
              <div className="w-8 h-8 rounded-md bg-[#EEF5F2] border border-[#D4E5DE] flex items-center justify-center shrink-0 text-[#143D2B]">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#17231D]">{item.title}</h3>
                <p className="text-xs text-[#526058] leading-relaxed">{item.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
