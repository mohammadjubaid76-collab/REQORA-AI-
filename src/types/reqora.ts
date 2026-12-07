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

export type PlanTier = 'free' | 'pro';
export type SubscriptionStatus = 'inactive' | 'active' | 'trialing' | 'past_due' | 'canceled';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  plan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: string | null;
  hasStripeCustomer: boolean;
  createdAt: string;
}

export interface UsageSummary {
  plan: PlanTier;
  billingMonth: string;
  used: number;
  limit: number | null;
  remaining: number | null;
  isUnlimited: boolean;
}

export interface SavedAnalysisSummary {
  id: string;
  projectTitle: string;
  readinessScore: number;
  readinessLabel: ReadinessLabel;
  requestExcerpt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAnalysisRecord {
  id: string;
  userId: string;
  requestText: string;
  projectTitle: string;
  readinessScore: number;
  readinessLabel: ReadinessLabel;
  analysis: AnalysisResult;
  editedBrief: ProjectBrief;
  checklist: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

