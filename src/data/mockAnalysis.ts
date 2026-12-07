import type {
  AnalysisResult,
  ChecklistItem,
  ClarificationQuestion,
  RequirementItem,
} from '../types/reqora.ts';

export const BAKERY_EXAMPLE_REQUEST =
  'Build a modern website for my bakery as soon as possible. It should help customers learn about our products and contact us.';

export const BAKERY_MOCK_ANALYSIS: AnalysisResult = {
  projectTitle: 'Bakery Informational Website',
  projectSummary:
    'A website for a bakery focused on helping customers learn about products and contact the business, submitted with urgent phrasing ("as soon as possible") and several undefined scope, design, timeline, and budget details.',
  readiness: {
    score: 34,
    label: 'Needs clarification',
    explanation:
      'Only the high-level purpose (product showcase and customer contact) is confirmed. Design expectations, e-commerce vs. brochure scope, page count, asset ownership, deadline, and budget remain unstated.',
  },
  requirements: [
    {
      id: 'REQ-1',
      category: 'Deliverable',
      text: 'Build a website for the bakery',
      status: 'confirmed',
      evidence: 'Build a modern website for my bakery',
      explanation: 'The client explicitly requests a website for their bakery business.',
      priority: 'high',
    },
    {
      id: 'REQ-2',
      category: 'Feature',
      text: 'Allow customers to learn about bakery products',
      status: 'confirmed',
      evidence: 'help customers learn about our products',
      explanation: 'Product presentation/information is clearly stated as a core goal.',
      priority: 'high',
    },
    {
      id: 'REQ-3',
      category: 'Feature',
      text: 'Provide a way for customers to contact the bakery',
      status: 'confirmed',
      evidence: 'and contact us.',
      explanation: 'Customer contact capability is explicitly requested.',
      priority: 'high',
    },
    {
      id: 'REQ-4',
      category: 'Design',
      text: 'Clarify what "modern" means for visual design and interaction',
      status: 'unclear',
      evidence: 'modern website',
      explanation:
        '"Modern" is subjective and could range from a clean static layout to custom animations or brand photography.',
      priority: 'medium',
    },
    {
      id: 'REQ-5',
      category: 'Feature',
      text: 'Determine whether customers should order online or only browse products',
      status: 'unclear',
      evidence: 'help customers learn about our products',
      explanation:
        'The phrase mentions learning about products, leaving it ambiguous whether online ordering, pre-orders, or checkout are needed.',
      priority: 'high',
    },
    {
      id: 'REQ-6',
      category: 'Deliverable',
      text: 'Number of pages and site structure',
      status: 'missing',
      evidence: null,
      explanation:
        'No evidence was found in the client request specifying a single-page site, multi-page structure, or specific page count.',
      priority: 'high',
    },
    {
      id: 'REQ-7',
      category: 'Content',
      text: 'Ownership of written copy, product descriptions, and bakery photography',
      status: 'missing',
      evidence: null,
      explanation:
        'No evidence was found in the client request indicating who will supply text copy, menu details, logo files, or product photos.',
      priority: 'high',
    },
    {
      id: 'REQ-8',
      category: 'Timeline',
      text: 'Specific target launch date or milestone schedule',
      status: 'missing',
      evidence: null,
      explanation:
        'No evidence was found in the client request giving a calendar deadline; "as soon as possible" expresses urgency without a target date.',
      priority: 'high',
    },
    {
      id: 'REQ-9',
      category: 'Budget',
      text: 'Approved project budget or range',
      status: 'missing',
      evidence: null,
      explanation:
        'No evidence was found in the client request mentioning budget expectations or spending limits.',
      priority: 'high',
    },
    {
      id: 'REQ-10',
      category: 'Success Criteria',
      text: 'Measurable launch or business success criteria',
      status: 'missing',
      evidence: null,
      explanation:
        'No evidence was found in the client request defining how success will be measured (e.g., contact inquiries, store visits, or sign-off criteria).',
      priority: 'low',
    },
  ],
  brief: {
    objective:
      'Build a website for the bakery that helps customers learn about its products and contact the business.',
    confirmedScope: [
      'Public-facing website for the bakery',
      'Product information so customers can learn about offerings',
      'Customer contact capability',
    ],
    deliverables: [
      'Bakery website featuring product information and customer contact capability',
    ],
    constraints: [
      'Client indicated urgency ("as soon as possible"), though no exact deadline is confirmed',
    ],
    toBeConfirmed: [
      'Visual style and expectations behind "modern website" (reference sites, branding, layout)',
      'Whether online ordering or pickup pre-orders are required, or product browsing only',
      'Total number of pages and site map',
      'Who provides product photos, menu copy, and brand assets',
      'Exact target launch date',
      'Project budget range',
      'Definition of project success and launch acceptance criteria',
    ],
  },
  checklist: [
    {
      id: 'CHK-1',
      text: 'Website built for the bakery',
      status: 'confirmed',
      evidence: 'Build a modern website for my bakery',
      completed: false,
    },
    {
      id: 'CHK-2',
      text: 'Product showcase section or pages for learning about offerings',
      status: 'confirmed',
      evidence: 'help customers learn about our products',
      completed: false,
    },
    {
      id: 'CHK-3',
      text: 'Customer contact section or mechanism',
      status: 'confirmed',
      evidence: 'and contact us.',
      completed: false,
    },
    {
      id: 'CHK-4',
      text: 'Confirm whether online ordering / payments are needed',
      status: 'to_confirm',
      evidence: 'help customers learn about our products',
      completed: false,
    },
    {
      id: 'CHK-5',
      text: 'Confirm page count, asset ownership, deadline, and budget before quoting',
      status: 'to_confirm',
      evidence: null,
      completed: false,
    },
  ],
  questions: [
    {
      id: 'Q-1',
      question:
        'Should the website only showcase your products, or do customers also need to place and pay for orders online?',
      reason:
        'E-commerce checkout and inventory management significantly change scope, timeline, and cost compared to an informational site.',
      priority: 'high',
      relatedRequirementId: 'REQ-5',
    },
    {
      id: 'Q-2',
      question:
        'Do you have a specific launch date or event driving the "as soon as possible" timeline?',
      reason:
        'A concrete target date helps determine what can be delivered safely in Phase 1.',
      priority: 'high',
      relatedRequirementId: 'REQ-8',
    },
    {
      id: 'Q-3',
      question:
        'What budget range have you allocated for designing and launching the website?',
      reason:
        'Knowing the budget ensures recommendations match what is realistic.',
      priority: 'high',
      relatedRequirementId: 'REQ-9',
    },
    {
      id: 'Q-4',
      question:
        'Will you provide all product descriptions, pricing, logo files, and bakery photography, or do you need help creating them?',
      reason:
        'Content and photography readiness directly impacts the launch schedule.',
      priority: 'high',
      relatedRequirementId: 'REQ-7',
    },
    {
      id: 'Q-5',
      question:
        'How many pages or sections do you envision (for example, Home, Menu/Products, About, Contact)?',
      reason:
        'Page count is unstated and is required before estimating design and development effort.',
      priority: 'medium',
      relatedRequirementId: 'REQ-6',
    },
    {
      id: 'Q-6',
      question:
        'Could you share 2–3 websites you consider "modern" so we align on visual style, layout, and tone?',
      reason:
        '"Modern" means different things across brands and needs visual alignment.',
      priority: 'medium',
      relatedRequirementId: 'REQ-4',
    },
    {
      id: 'Q-7',
      question:
        'How should customers reach you on the site—a contact form, phone/email details, store hours, or a map?',
      reason:
        'Clarifies the exact functionality required for the confirmed contact goal.',
      priority: 'medium',
      relatedRequirementId: 'REQ-3',
    },
    {
      id: 'Q-8',
      question:
        'What would make this website a success for your bakery three months after launch?',
      reason:
        'Establishes clear success criteria and measurable goals.',
      priority: 'low',
      relatedRequirementId: 'REQ-10',
    },
  ],
};

function splitIntoClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
}

const VAGUE_TERMS = [
  'modern',
  'clean',
  'simple',
  'asap',
  'as soon as possible',
  'soon',
  'affordable',
  'cheap',
  'fast',
  'interactive',
  'some kind of',
  'maybe',
  'around',
  'etc',
  'sleek',
  'nice',
];

export function analyzeClientRequestMock(rawInput: string): AnalysisResult {
  const normalized = rawInput.trim();
  if (normalized === BAKERY_EXAMPLE_REQUEST) {
    return {
      ...BAKERY_MOCK_ANALYSIS,
      requirements: BAKERY_MOCK_ANALYSIS.requirements.map((r) => ({ ...r })),
      brief: {
        objective: BAKERY_MOCK_ANALYSIS.brief.objective,
        confirmedScope: [...BAKERY_MOCK_ANALYSIS.brief.confirmedScope],
        deliverables: [...BAKERY_MOCK_ANALYSIS.brief.deliverables],
        constraints: [...BAKERY_MOCK_ANALYSIS.brief.constraints],
        toBeConfirmed: [...BAKERY_MOCK_ANALYSIS.brief.toBeConfirmed],
      },
      checklist: BAKERY_MOCK_ANALYSIS.checklist.map((c) => ({ ...c })),
      questions: BAKERY_MOCK_ANALYSIS.questions.map((q) => ({ ...q })),
    };
  }

  const clauses = splitIntoClauses(normalized);
  const lowerFull = normalized.toLowerCase();

  const requirements: RequirementItem[] = [];
  const confirmedScope: string[] = [];
  const deliverables: string[] = [];
  const constraints: string[] = [];
  const toBeConfirmed: string[] = [];
  const checklist: ChecklistItem[] = [];
  const questions: ClarificationQuestion[] = [];

  let reqCounter = 1;
  let chkCounter = 1;
  let qCounter = 1;

  // Extract explicit statements and ambiguous clauses from the user's actual text
  for (const clause of clauses.slice(0, 8)) {
    const lower = clause.toLowerCase();
    const matchedVague = VAGUE_TERMS.find((term) => lower.includes(term));

    if (matchedVague) {
      const id = `REQ-${reqCounter++}`;
      requirements.push({
        id,
        category: lower.includes('asap') || lower.includes('soon') ? 'Timeline' : 'Scope / Design',
        text: `Clarify ambiguous phrasing ("${matchedVague}") in client statement`,
        status: 'unclear',
        evidence: clause,
        explanation: `The phrase "${matchedVague}" appears in the request without measurable criteria or concrete specifications.`,
        priority: 'high',
      });
      toBeConfirmed.push(`Clarify "${matchedVague}" in: "${clause}"`);
      checklist.push({
        id: `CHK-${chkCounter++}`,
        text: `Confirm expectations around "${matchedVague}"`,
        status: 'to_confirm',
        evidence: clause,
        completed: false,
      });
      questions.push({
        id: `Q-${qCounter++}`,
        question: `When you mention "${matchedVague}", what specific outcome, style, or target do you have in mind?`,
        reason: 'Removes subjective interpretation before scoping or quoting.',
        priority: 'high',
        relatedRequirementId: id,
      });
    } else {
      const id = `REQ-${reqCounter++}`;
      const isConstraint =
        lower.includes('budget') ||
        lower.includes('$') ||
        lower.includes('week') ||
        lower.includes('month') ||
        lower.includes('mobile') ||
        lower.includes('deadline');
      const category = isConstraint ? 'Constraint' : 'Feature';

      requirements.push({
        id,
        category,
        text: clause.replace(/[.]+$/, ''),
        status: 'confirmed',
        evidence: clause,
        explanation: 'Directly stated in the submitted client request.',
        priority: 'high',
      });

      if (isConstraint) {
        constraints.push(clause.replace(/[.]+$/, ''));
      } else {
        confirmedScope.push(clause.replace(/[.]+$/, ''));
        deliverables.push(clause.replace(/[.]+$/, ''));
      }

      checklist.push({
        id: `CHK-${chkCounter++}`,
        text: clause.replace(/[.]+$/, ''),
        status: 'confirmed',
        evidence: clause,
        completed: false,
      });
    }
  }

  // Check standard essential dimensions conservatively
  const hasTimeline = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d+\s*(day|week|month)|q[1-4]|deadline|launch date)\b/i.test(
    lowerFull
  );
  if (!hasTimeline) {
    const id = `REQ-${reqCounter++}`;
    requirements.push({
      id,
      category: 'Timeline',
      text: 'Specific target launch date and review milestones',
      status: 'missing',
      evidence: null,
      explanation: 'No evidence was found in the client request specifying a concrete calendar deadline.',
      priority: 'high',
    });
    toBeConfirmed.push('Confirmed target launch date and milestone schedule');
    questions.push({
      id: `Q-${qCounter++}`,
      question: 'What is your target launch date, and are there any fixed external deadlines?',
      reason: 'Required to plan delivery phases and verify feasibility.',
      priority: 'high',
      relatedRequirementId: id,
    });
  }

  const hasBudget = /(\$\s*\d|\bbudget\b|\busd\b|\beur\b|\bgbp\b|\bcost\b|\bprice\b)/i.test(
    lowerFull
  );
  if (!hasBudget) {
    const id = `REQ-${reqCounter++}`;
    requirements.push({
      id,
      category: 'Budget',
      text: 'Approved project budget or spending range',
      status: 'missing',
      evidence: null,
      explanation: 'No evidence was found in the client request stating an allocated budget.',
      priority: 'high',
    });
    toBeConfirmed.push('Approved project budget range');
    questions.push({
      id: `Q-${qCounter++}`,
      question: 'What budget range have you set aside for this project?',
      reason: 'Helps tailor architecture and phase recommendations to your budget.',
      priority: 'high',
      relatedRequirementId: id,
    });
  }

  const hasContentOwner = /\b(copy|content|photos|images|branding|logo|assets)\b/i.test(lowerFull);
  if (!hasContentOwner) {
    const id = `REQ-${reqCounter++}`;
    requirements.push({
      id,
      category: 'Content',
      text: 'Ownership of copywriting, imagery, and brand assets',
      status: 'missing',
      evidence: null,
      explanation: 'No evidence was found in the client request clarifying who provides text, images, and brand assets.',
      priority: 'medium',
    });
    toBeConfirmed.push('Owner of written copy, images, and brand assets');
    questions.push({
      id: `Q-${qCounter++}`,
      question: 'Will your team provide finalized copy, imagery, and brand assets before development begins?',
      reason: 'Missing content frequently delays design and launch timelines.',
      priority: 'medium',
      relatedRequirementId: id,
    });
  }

  const hasSuccess = /\b(kpi|metric|conversion|success|goal|measure|sign-off|acceptance)\b/i.test(
    lowerFull
  );
  if (!hasSuccess) {
    const id = `REQ-${reqCounter++}`;
    requirements.push({
      id,
      category: 'Success Criteria',
      text: 'Measurable success and launch acceptance criteria',
      status: 'missing',
      evidence: null,
      explanation: 'No evidence was found in the client request defining measurable success or acceptance criteria.',
      priority: 'low',
    });
    toBeConfirmed.push('Launch acceptance and success criteria');
    questions.push({
      id: `Q-${qCounter++}`,
      question: 'How will you evaluate whether the project is ready for sign-off and successful after launch?',
      reason: 'Aligns both sides on concrete completion criteria.',
      priority: 'low',
      relatedRequirementId: id,
    });
  }

  const confirmedCount = requirements.filter((r) => r.status === 'confirmed').length;
  const totalCount = requirements.length || 1;
  const ratio = Math.round((confirmedCount / totalCount) * 100);
  const score = Math.max(15, Math.min(85, ratio));
  const label =
    score >= 70 ? 'Ready for review' : score >= 40 ? 'Partially clear' : 'Needs clarification';

  const firstClause = clauses[0] ?? normalized.slice(0, 72);

  return {
    projectTitle: 'Client Request Brief (Local Analysis)',
    projectSummary: `Parsed ${requirements.length} requirement items from the submitted request. Confirmed facts are separated from ambiguous phrasing and unstated project essentials.`,
    readiness: {
      score,
      label,
      explanation: `${confirmedCount} of ${requirements.length} identified items are explicitly confirmed. Remaining unclear or missing details require client confirmation before finalizing scope.`,
    },
    requirements,
    brief: {
      objective:
        confirmedScope[0] ||
        `Deliver the core project requested by the client: "${firstClause.slice(0, 120)}"`,
      confirmedScope,
      deliverables: deliverables.length > 0 ? deliverables : [],
      constraints,
      toBeConfirmed,
    },
    checklist,
    questions,
  };
}
