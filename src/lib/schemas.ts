import { z } from 'zod';

export const MAX_CLIENT_REQUEST_LENGTH = 20000;
export const MIN_CLIENT_REQUEST_LENGTH = 1;

export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string({ error: 'requestText must be a string.' })
    .trim()
    .min(
      MIN_CLIENT_REQUEST_LENGTH,
      'Please paste a client request before analyzing.'
    )
    .max(
      MAX_CLIENT_REQUEST_LENGTH,
      `Client request cannot exceed ${MAX_CLIENT_REQUEST_LENGTH.toLocaleString()} characters.`
    ),
});

export const RequirementStatusSchema = z.enum(['confirmed', 'unclear', 'missing']);
export const PriorityLevelSchema = z.enum(['high', 'medium', 'low']);
export const ChecklistStatusSchema = z.enum(['confirmed', 'to_confirm']);
export const ReadinessLabelSchema = z.enum([
  'Needs clarification',
  'Partially clear',
  'Ready for review',
]);

export const GeminiRequirementSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  text: z.string().min(1),
  status: RequirementStatusSchema,
  evidence: z.string().nullable(),
  explanation: z.string().min(1),
  priority: PriorityLevelSchema,
});

export const GeminiBriefSchema = z.object({
  objective: z.string().min(1),
  confirmedScope: z.array(z.string()),
  deliverables: z.array(z.string()),
  constraints: z.array(z.string()),
  toBeConfirmed: z.array(z.string()),
});

export const GeminiChecklistItemSchema = z.object({
  text: z.string().min(1),
  status: ChecklistStatusSchema,
  evidence: z.string().nullable(),
});

export const GeminiQuestionSchema = z.object({
  question: z.string().min(1),
  reason: z.string().min(1),
  priority: PriorityLevelSchema,
  relatedRequirementId: z.string().nullable(),
});

export const GeminiReadinessSchema = z.object({
  score: z.number().int().min(0).max(100),
  label: ReadinessLabelSchema,
  explanation: z.string().min(1),
});

export const GeminiAnalysisResponseSchema = z.object({
  projectTitle: z.string().min(1),
  projectSummary: z.string().min(1),
  requirements: z.array(GeminiRequirementSchema).min(1),
  brief: GeminiBriefSchema,
  checklist: z.array(GeminiChecklistItemSchema),
  questions: z.array(GeminiQuestionSchema),
  readiness: GeminiReadinessSchema,
});

export const FrontendChecklistItemSchema = GeminiChecklistItemSchema.extend({
  id: z.string().min(1),
  completed: z.boolean(),
});

export const FrontendAnalysisResultSchema = z.object({
  projectTitle: z.string().min(1),
  projectSummary: z.string().min(1),
  readiness: GeminiReadinessSchema,
  requirements: z.array(GeminiRequirementSchema).min(1),
  brief: GeminiBriefSchema,
  checklist: z.array(FrontendChecklistItemSchema),
  questions: z.array(
    GeminiQuestionSchema.extend({
      id: z.string().min(1),
    })
  ),
});

export const SignUpSchema = z.object({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name cannot exceed 80 characters.'),
  email: z
    .string({ error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(254, 'Email is too long.'),
  password: z
    .string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.'),
});

export const SignInSchema = z.object({
  email: z
    .string({ error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(254, 'Email is too long.'),
  password: z
    .string({ error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128, 'Password is too long.'),
});

export const UpdateAnalysisSchema = z.object({
  brief: GeminiBriefSchema,
  checklist: z.array(FrontendChecklistItemSchema),
});

export const CreateCheckoutSchema = z.object({
  plan: z.literal('pro'),
});

export type GeminiAnalysisResponse = z.infer<typeof GeminiAnalysisResponseSchema>;

