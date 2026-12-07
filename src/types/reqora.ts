export type RequirementStatus = 'confirmed' | 'unclear' | 'missing';
export type PriorityLevel = 'high' | 'medium' | 'low';
export type ChecklistStatus = 'confirmed' | 'to_confirm';
export type ReadinessLabel = 'Needs clarification' | 'Partially clear' | 'Ready for review';

export interface RequirementItem {
  id: string;
  category: string;
  text: string;
  status: RequirementStatus;
  evidence: string | null;
  explanation: string;
  priority: PriorityLevel;
}

export interface ProjectBrief {
  objective: string;
  confirmedScope: string[];
  deliverables: string[];
  constraints: string[];
  toBeConfirmed: string[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  status: ChecklistStatus;
  evidence: string | null;
  completed: boolean;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  reason: string;
  priority: PriorityLevel;
  relatedRequirementId: string | null;
}

export interface ReadinessAssessment {
  score: number;
  label: ReadinessLabel;
  explanation: string;
}

export interface AnalysisResult {
  projectTitle: string;
  projectSummary: string;
  readiness: ReadinessAssessment;
  requirements: RequirementItem[];
  brief: ProjectBrief;
  checklist: ChecklistItem[];
  questions: ClarificationQuestion[];
}
