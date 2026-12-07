import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { ChecklistStatus, PriorityLevel, RequirementStatus } from '../types/reqora';

export function RequirementStatusBadge({ status }: { status: RequirementStatus }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] whitespace-nowrap shrink-0">
        <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] whitespace-nowrap shrink-0">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Missing
    </span>
  );
}

export function ChecklistStatusBadge({ status }: { status: ChecklistStatus }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] whitespace-nowrap shrink-0">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      To confirm
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  if (priority === 'high') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        High priority
      </span>
    );
  }
  if (priority === 'medium') {
    return (
      <span className="text-xs font-medium text-[#B45309] whitespace-nowrap shrink-0">
        Medium priority
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-[#526058] whitespace-nowrap shrink-0">
      Low priority
    </span>
  );
}
