import type { AnalysisResult, ChecklistItem, ProjectBrief, RequirementStatus } from '../types/reqora.ts';

function statusHeading(status: RequirementStatus): string {
  switch (status) {
    case 'confirmed':
      return 'CONFIRMED';
    case 'unclear':
      return 'UNCLEAR';
    case 'missing':
      return 'MISSING';
  }
}

export function formatBriefForCopy(
  projectTitle: string,
  brief: ProjectBrief,
  checklist: ChecklistItem[]
): string {
  const lines: string[] = [];

  lines.push(`Project Brief: ${projectTitle}`);
  lines.push('');
  lines.push('Objective:');
  lines.push(brief.objective || 'To be confirmed');
  lines.push('');

  lines.push('Confirmed Scope:');
  if (brief.confirmedScope.length > 0) {
    brief.confirmedScope.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');

  lines.push('Deliverables:');
  if (brief.deliverables.length > 0) {
    brief.deliverables.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');

  lines.push('Constraints:');
  if (brief.constraints.length > 0) {
    brief.constraints.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None confirmed');
  }
  lines.push('');

  lines.push('To Be Confirmed:');
  if (brief.toBeConfirmed.length > 0) {
    brief.toBeConfirmed.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None');
  }
  lines.push('');

  lines.push('Deliverables Checklist:');
  if (checklist.length > 0) {
    checklist.forEach((c) => {
      const box = c.completed ? 'x' : ' ';
      const statusLabel = c.status === 'confirmed' ? 'Confirmed' : 'To confirm';
      lines.push(`- [${box}] ${c.text} (${statusLabel})`);
    });
  } else {
    lines.push('- [ ] To be confirmed');
  }

  return lines.join('\n').trim() + '\n';
}

export function formatCompleteBriefForCopy(
  analysis: AnalysisResult,
  brief: ProjectBrief,
  checklist: ChecklistItem[],
  analysisSource: 'gemini' | 'demo'
): string {
  const lines: string[] = [];

  lines.push(`PROJECT BRIEF: ${analysis.projectTitle}`);
  lines.push(
    analysisSource === 'gemini'
      ? 'Source: Live Gemini Analysis (Evidence-Backed)'
      : 'Source: Demo Mode (Local Mock Data — Not Live AI Output)'
  );
  lines.push(
    `Readiness: ${analysis.readiness.score}/100 (${analysis.readiness.label}) — ${analysis.readiness.explanation}`
  );
  lines.push('');
  lines.push('SUMMARY');
  lines.push(analysis.projectSummary);
  lines.push('');

  lines.push('OBJECTIVE');
  lines.push(brief.objective || 'To be confirmed');
  lines.push('');

  lines.push('CONFIRMED SCOPE');
  if (brief.confirmedScope.length > 0) {
    brief.confirmedScope.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');

  lines.push('DELIVERABLES');
  if (brief.deliverables.length > 0) {
    brief.deliverables.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');

  lines.push('CONSTRAINTS');
  if (brief.constraints.length > 0) {
    brief.constraints.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None confirmed');
  }
  lines.push('');

  lines.push('TO BE CONFIRMED');
  if (brief.toBeConfirmed.length > 0) {
    brief.toBeConfirmed.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None');
  }
  lines.push('');

  lines.push(`REQUIREMENTS & CLASSIFICATIONS (${analysis.requirements.length})`);
  analysis.requirements.forEach((req) => {
    lines.push(
      `- [${statusHeading(req.status)}] ${req.id} (${req.category}, ${req.priority} priority): ${req.text}`
    );
    lines.push(`  Note: ${req.explanation}`);
    lines.push(
      req.evidence
        ? `  Evidence: "${req.evidence}"`
        : '  Evidence: None found in client request'
    );
  });
  lines.push('');

  lines.push('DELIVERABLES CHECKLIST');
  if (checklist.length > 0) {
    checklist.forEach((c) => {
      const box = c.completed ? 'x' : ' ';
      const statusLabel = c.status === 'confirmed' ? 'Confirmed' : 'To confirm';
      const evidenceNote = c.evidence ? ` — Evidence: "${c.evidence}"` : '';
      lines.push(`- [${box}] ${c.text} (${statusLabel})${evidenceNote}`);
    });
  } else {
    lines.push('- [ ] To be confirmed');
  }
  lines.push('');

  lines.push(`CLIENT CLARIFICATION QUESTIONS (${analysis.questions.length})`);
  if (analysis.questions.length > 0) {
    analysis.questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.priority.toUpperCase()} PRIORITY] ${q.question}`);
      lines.push(`   Why it matters: ${q.reason}`);
    });
  } else {
    lines.push('- None');
  }

  return lines.join('\n').trim() + '\n';
}

export function formatQuestionsForCopy(analysis: AnalysisResult): string {
  const lines: string[] = [];
  lines.push(`Client Clarification Questions — ${analysis.projectTitle}`);
  lines.push('');
  analysis.questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.priority.toUpperCase()} PRIORITY] ${q.question}`);
    lines.push(`   Reason: ${q.reason}`);
    lines.push('');
  });
  return lines.join('\n').trim() + '\n';
}

export function formatBriefMarkdown(
  analysis: AnalysisResult,
  brief: ProjectBrief,
  checklist: ChecklistItem[],
  analysisSource: 'gemini' | 'demo'
): string {
  const lines: string[] = [];
  lines.push(`# ${analysis.projectTitle}`);
  lines.push('');
  lines.push(
    analysisSource === 'gemini'
      ? '_Generated by Reqora AI (Live Gemini Analysis)_'
      : '_Generated by Reqora AI (Demo Mode — Local Mock Data)_'
  );
  lines.push('');
  lines.push(`**Readiness:** ${analysis.readiness.score}/100 (${analysis.readiness.label})`);
  lines.push('');
  lines.push(analysis.projectSummary);
  lines.push('');
  lines.push('## Objective');
  lines.push(brief.objective || 'To be confirmed');
  lines.push('');
  lines.push('## Confirmed Scope');
  if (brief.confirmedScope.length > 0) {
    brief.confirmedScope.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');
  lines.push('## Deliverables');
  if (brief.deliverables.length > 0) {
    brief.deliverables.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- To be confirmed');
  }
  lines.push('');
  lines.push('## Constraints');
  if (brief.constraints.length > 0) {
    brief.constraints.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None confirmed');
  }
  lines.push('');
  lines.push('## To Be Confirmed');
  if (brief.toBeConfirmed.length > 0) {
    brief.toBeConfirmed.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push('- None');
  }
  lines.push('');
  lines.push('## Requirements & Evidence');
  analysis.requirements.forEach((req) => {
    lines.push(
      `- **[${statusHeading(req.status)}] ${req.id} (${req.category}, ${req.priority}):** ${req.text}`
    );
    lines.push(`  - Explanation: ${req.explanation}`);
    lines.push(
      req.evidence
        ? `  - Evidence: "${req.evidence}"`
        : '  - Evidence: _None found in client request_'
    );
  });
  lines.push('');
  lines.push('## Deliverables Checklist');
  if (checklist.length > 0) {
    checklist.forEach((c) => {
      const box = c.completed ? 'x' : ' ';
      const statusLabel = c.status === 'confirmed' ? 'Confirmed' : 'To confirm';
      const evidenceNote = c.evidence ? ` — Evidence: "${c.evidence}"` : '';
      lines.push(`- [${box}] ${c.text} (${statusLabel})${evidenceNote}`);
    });
  } else {
    lines.push('- [ ] To be confirmed');
  }
  lines.push('');
  lines.push('## Client Clarification Questions');
  if (analysis.questions.length > 0) {
    analysis.questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.question}`);
      lines.push(`   - Why it matters: ${q.reason}`);
    });
  } else {
    lines.push('- None');
  }

  return lines.join('\n').trim() + '\n';
}
