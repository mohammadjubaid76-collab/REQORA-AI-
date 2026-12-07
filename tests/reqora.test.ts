import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  AnalyzeRequestSchema,
  FrontendAnalysisResultSchema,
  GeminiAnalysisResponseSchema,
  MAX_CLIENT_REQUEST_LENGTH,
} from '../src/lib/schemas.ts';
import {
  AnalysisServiceError,
  analyzeClientRequestWithGemini,
  classifyGeminiUpstreamError,
  parseAndValidateModelOutput,
  validateEvidenceStrict,
} from '../src/lib/analyzeService.ts';
import {
  analyzeClientRequestMock,
  BAKERY_EXAMPLE_REQUEST,
  BAKERY_MOCK_ANALYSIS,
} from '../src/data/mockAnalysis.ts';
import {
  formatBriefMarkdown,
  formatCompleteBriefForCopy,
} from '../src/utils/briefFormatter.ts';
import { triggerBrowserPrint } from '../src/utils/clipboard.ts';
import { createApiApp, getConfiguredApiKey } from '../server.ts';

async function withTestServer(
  options: Parameters<typeof createApiApp>[0],
  run: (baseUrl: string) => Promise<void>
) {
  const app = createApiApp(options);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('Request & Response Zod Schemas', () => {
  it('trims valid requestText and rejects blank, non-string, or oversized requests', () => {
    const valid = AnalyzeRequestSchema.safeParse({
      requestText: '  Build a customer portal for order tracking.  ',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.requestText, 'Build a customer portal for order tracking.');
    }

    assert.equal(AnalyzeRequestSchema.safeParse({ requestText: '   \n\t  ' }).success, false);
    assert.equal(AnalyzeRequestSchema.safeParse({ requestText: '' }).success, false);
    assert.equal(AnalyzeRequestSchema.safeParse({ requestText: 123 }).success, false);
    assert.equal(
      AnalyzeRequestSchema.safeParse({
        requestText: 'a'.repeat(MAX_CLIENT_REQUEST_LENGTH + 1),
      }).success,
      false
    );
  });

  it('validates structured Gemini response and frontend AnalysisResult schemas', () => {
    const validGemini = GeminiAnalysisResponseSchema.safeParse(BAKERY_MOCK_ANALYSIS);
    assert.equal(validGemini.success, true);

    const validFrontend = FrontendAnalysisResultSchema.safeParse(BAKERY_MOCK_ANALYSIS);
    assert.equal(validFrontend.success, true);

    const invalidScore = FrontendAnalysisResultSchema.safeParse({
      ...BAKERY_MOCK_ANALYSIS,
      readiness: {
        ...BAKERY_MOCK_ANALYSIS.readiness,
        score: 140,
      },
    });
    assert.equal(invalidScore.success, false);

    const invalidEmptyReqs = GeminiAnalysisResponseSchema.safeParse({
      ...BAKERY_MOCK_ANALYSIS,
      requirements: [],
    });
    assert.equal(invalidEmptyReqs.success, false);
  });
});

describe('Strict Verbatim Evidence Rules', () => {
  it('passes when confirmed/unclear evidence are exact substrings and missing evidence is null', () => {
    const issues = validateEvidenceStrict(BAKERY_MOCK_ANALYSIS, BAKERY_EXAMPLE_REQUEST);
    assert.deepEqual(issues, []);
  });

  it('rejects paraphrased/non-verbatim evidence on confirmed requirements', () => {
    const badData = structuredClone(BAKERY_MOCK_ANALYSIS);
    badData.requirements[0].evidence = 'Build a sleek website for my bakery'; // altered word
    const issues = validateEvidenceStrict(badData, BAKERY_EXAMPLE_REQUEST);
    assert.equal(issues.length > 0, true);
  });

  it('rejects null evidence on confirmed requirements and non-null evidence on missing requirements', () => {
    const missingConfirmedQuote = structuredClone(BAKERY_MOCK_ANALYSIS);
    missingConfirmedQuote.requirements[0].evidence = null;
    assert.equal(
      validateEvidenceStrict(missingConfirmedQuote, BAKERY_EXAMPLE_REQUEST).length > 0,
      true
    );

    const missingWithQuote = structuredClone(BAKERY_MOCK_ANALYSIS);
    const missingIdx = missingWithQuote.requirements.findIndex((r) => r.status === 'missing');
    assert.notEqual(missingIdx, -1);
    missingWithQuote.requirements[missingIdx].evidence = 'bakery';
    assert.equal(
      validateEvidenceStrict(missingWithQuote, BAKERY_EXAMPLE_REQUEST).length > 0,
      true
    );
  });

  it('parses markdown-fenced JSON and classifies schema vs evidence failures', () => {
    const fenced = `\`\`\`json\n${JSON.stringify(BAKERY_MOCK_ANALYSIS)}\n\`\`\``;
    const okResult = parseAndValidateModelOutput(fenced, BAKERY_EXAMPLE_REQUEST);
    assert.equal(Boolean(okResult.data), true);

    const malformed = parseAndValidateModelOutput('{not json', BAKERY_EXAMPLE_REQUEST);
    assert.equal(malformed.failureKind, 'schema');

    const badSchema = parseAndValidateModelOutput(
      JSON.stringify({ ...BAKERY_MOCK_ANALYSIS, requirements: [] }),
      BAKERY_EXAMPLE_REQUEST
    );
    assert.equal(badSchema.failureKind, 'schema');

    const badEvidencePayload = structuredClone(BAKERY_MOCK_ANALYSIS);
    badEvidencePayload.requirements[0].evidence = 'paraphrased quote not in request';
    const badEvidence = parseAndValidateModelOutput(
      JSON.stringify(badEvidencePayload),
      BAKERY_EXAMPLE_REQUEST
    );
    assert.equal(badEvidence.failureKind, 'evidence');
  });
});

describe('Demo Mode Fallback Compliance', () => {
  it('produces schema-valid and evidence-compliant output for the example request', () => {
    const demo = analyzeClientRequestMock(BAKERY_EXAMPLE_REQUEST);
    assert.equal(FrontendAnalysisResultSchema.safeParse(demo).success, true);
    assert.deepEqual(validateEvidenceStrict(demo, BAKERY_EXAMPLE_REQUEST), []);
  });

  it('produces schema-valid and evidence-compliant output for custom client text', () => {
    const customText =
      'We need a modern booking portal for our dental clinic. Patients should see services and book appointments online.';
    const demo = analyzeClientRequestMock(customText);
    assert.equal(FrontendAnalysisResultSchema.safeParse(demo).success, true);
    assert.deepEqual(validateEvidenceStrict(demo, customText), []);
  });
});

describe('Express API Key & Endpoint Behavior', () => {
  it('ignores blank or placeholder GEMINI_API_KEY values', () => {
    assert.equal(getConfiguredApiKey({}), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: '   ' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'paste_your_actual_key_here' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'your_actual_gemini_api_key' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'test-key-value' }), 'test-key-value');
  });

  it('reports geminiConfigured accurately on GET /api/health without leaking secrets', async () => {
    await withTestServer({ getApiKey: () => null }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      const body = (await res.json()) as { status: string; geminiConfigured: boolean };
      assert.deepEqual(body, { status: 'ok', geminiConfigured: false });
    });

    await withTestServer({ getApiKey: () => 'fake-test-secret-do-not-leak' }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.equal(text.includes('fake-test-secret-do-not-leak'), false);
      assert.deepEqual(JSON.parse(text), { status: 'ok', geminiConfigured: true });
    });
  });

  it('returns 503 MISSING_API_KEY with demoAvailable=true when key is missing and never invokes analyzer', async () => {
    let called = false;
    await withTestServer(
      {
        getApiKey: () => null,
        analyzeFn: async () => {
          called = true;
          return BAKERY_MOCK_ANALYSIS;
        },
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(res.status, 503);
        const body = (await res.json()) as { code: string; demoAvailable: boolean };
        assert.equal(body.code, 'MISSING_API_KEY');
        assert.equal(body.demoAvailable, true);
        assert.equal(called, false);
      }
    );
  });

  it('returns 400 on malformed JSON or empty input and 404 JSON on unknown /api routes', async () => {
    await withTestServer({ getApiKey: () => 'test-key' }, async (baseUrl) => {
      const badJsonRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      assert.equal(badJsonRes.status, 400);
      const badJsonBody = (await badJsonRes.json()) as { code: string };
      assert.equal(badJsonBody.code, 'MALFORMED_REQUEST_JSON');

      const blankRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: '   ' }),
      });
      assert.equal(blankRes.status, 400);
      const blankBody = (await blankRes.json()) as { code: string };
      assert.equal(blankBody.code, 'INVALID_INPUT');

      const notFoundRes = await fetch(`${baseUrl}/api/unknown-route`);
      assert.equal(notFoundRes.status, 404);
      const notFoundBody = (await notFoundRes.json()) as { code: string };
      assert.equal(notFoundBody.code, 'NOT_FOUND');
    });
  });

  it('returns validated AnalysisResult on success and safe error codes when validation fails', async () => {
    await withTestServer(
      {
        getApiKey: () => 'fake-test-secret',
        analyzeFn: async (requestText, apiKey) => {
          assert.equal(requestText, BAKERY_EXAMPLE_REQUEST);
          assert.equal(apiKey, 'fake-test-secret');
          return BAKERY_MOCK_ANALYSIS;
        },
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: `  ${BAKERY_EXAMPLE_REQUEST}  ` }),
        });
        assert.equal(res.status, 200);
        const bodyText = await res.text();
        assert.equal(bodyText.includes('fake-test-secret'), false);
        const parsed = FrontendAnalysisResultSchema.safeParse(JSON.parse(bodyText));
        assert.equal(parsed.success, true);
      }
    );

    await withTestServer(
      {
        getApiKey: () => 'fake-test-secret',
        analyzeFn: async () => {
          throw new AnalysisServiceError(
            'Evidence check failed.',
            502,
            'EVIDENCE_VALIDATION_FAILED'
          );
        },
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(res.status, 502);
        const body = (await res.json()) as { code: string; demoAvailable: boolean };
        assert.equal(body.code, 'EVIDENCE_VALIDATION_FAILED');
        assert.equal(body.demoAvailable, true);
      }
    );
  });
});

describe('Gemini Quota / Rate-Limit & Upstream Error Handling', () => {
  it('classifies 429, RESOURCE_EXHAUSTED, and quota errors as HTTP 429 RATE_LIMITED without exposing secrets', () => {
    const cases: unknown[] = [
      Object.assign(new Error('429 Too Many Requests for key fake-key-123'), { status: 429 }),
      new Error('{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}'),
      { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'API quota limit reached' } },
      new Error('You exceeded your current quota, please check your plan and billing details.'),
    ];

    for (const err of cases) {
      const classified = classifyGeminiUpstreamError(err);
      assert.equal(classified.statusCode, 429);
      assert.equal(classified.code, 'RATE_LIMITED');
      assert.equal(
        classified.message,
        'Gemini API limit reached. Please try again later or check API quota.'
      );
      assert.equal(classified.demoAvailable, true);
      assert.equal(classified.message.includes('fake-key-123'), false);
    }
  });

  it('does NOT perform rapid retries on 429 quota errors and never misreports them as JSON/schema errors', async () => {
    let callCount = 0;

    await assert.rejects(
      () =>
        analyzeClientRequestWithGemini(BAKERY_EXAMPLE_REQUEST, 'fake-test-secret', {
          generateContent: async () => {
            callCount += 1;
            const err = new Error(
              '{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}'
            ) as Error & { status?: number };
            err.status = 429;
            throw err;
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof AnalysisServiceError);
        assert.equal(err.statusCode, 429);
        assert.equal(err.code, 'RATE_LIMITED');
        assert.equal(
          err.message,
          'Gemini API limit reached. Please try again later or check API quota.'
        );
        assert.equal(err.demoAvailable, true);
        return true;
      }
    );

    assert.equal(callCount, 1);
  });

  it('returns HTTP 429 with safe user-facing message from POST /api/analyze on quota errors', async () => {
    let callCount = 0;

    await withTestServer(
      {
        getApiKey: () => 'fake-test-secret-xyz',
        analyzeFn: (requestText, apiKey) =>
          analyzeClientRequestWithGemini(requestText, apiKey, {
            generateContent: async () => {
              callCount += 1;
              throw Object.assign(
                new Error('RESOURCE_EXHAUSTED: Quota exceeded for fake-test-secret-xyz'),
                { status: 429 }
              );
            },
          }),
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });

        assert.equal(res.status, 429);
        const text = await res.text();
        assert.equal(text.includes('fake-test-secret-xyz'), false);
        const body = JSON.parse(text) as {
          error: string;
          code: string;
          demoAvailable: boolean;
        };
        assert.equal(body.code, 'RATE_LIMITED');
        assert.equal(
          body.error,
          'Gemini API limit reached. Please try again later or check API quota.'
        );
        assert.equal(body.demoAvailable, true);
        assert.equal(callCount, 1);
      }
    );
  });

  it('handles invalid JSON/schema errors separately from quota errors', async () => {
    let callCount = 0;

    await assert.rejects(
      () =>
        analyzeClientRequestWithGemini(BAKERY_EXAMPLE_REQUEST, 'fake-test-secret', {
          generateContent: async () => {
            callCount += 1;
            return { text: 'not valid json {' };
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof AnalysisServiceError);
        assert.equal(err.statusCode, 502);
        assert.equal(err.code, 'SCHEMA_VALIDATION_FAILED');
        return true;
      }
    );

    assert.equal(callCount, 2); // initial attempt + 1 repair retry
  });

  it('handles API key rejection (403) separately from quota errors', async () => {
    const err = classifyGeminiUpstreamError(
      Object.assign(new Error('PERMISSION_DENIED: API_KEY_INVALID'), { status: 403 })
    );
    assert.equal(err.statusCode, 403);
    assert.equal(err.code, 'API_KEY_INVALID');
  });
});

describe('Copy, Print & PDF Export Actions', () => {
  it('formats complete brief copy text with edited brief, requirements, evidence quotes, checklist, and questions', () => {
    const editedBrief = {
      ...BAKERY_MOCK_ANALYSIS.brief,
      objective: 'Edited objective for bakery website launch.',
    };
    const toggledChecklist = BAKERY_MOCK_ANALYSIS.checklist.map((item, idx) =>
      idx === 0 ? { ...item, completed: true } : item
    );

    const output = formatCompleteBriefForCopy(
      BAKERY_MOCK_ANALYSIS,
      editedBrief,
      toggledChecklist,
      'gemini'
    );

    assert.ok(output.includes(BAKERY_MOCK_ANALYSIS.projectTitle));
    assert.ok(output.includes('Live Gemini Analysis'));
    assert.ok(output.includes('Edited objective for bakery website launch.'));
    assert.ok(output.includes('[CONFIRMED] REQ-1'));
    assert.ok(output.includes('Evidence: "Build a modern website for my bakery"'));
    assert.ok(output.includes('- [x] Website built for the bakery'));
    assert.ok(output.includes('CLIENT CLARIFICATION QUESTIONS'));
    assert.ok(output.includes(BAKERY_MOCK_ANALYSIS.questions[0].question));

    const demoMarkdown = formatBriefMarkdown(
      BAKERY_MOCK_ANALYSIS,
      editedBrief,
      toggledChecklist,
      'demo'
    );
    assert.ok(demoMarkdown.includes('Demo Mode — Local Mock Data'));
    assert.ok(demoMarkdown.includes('## Requirements & Evidence'));
    assert.ok(demoMarkdown.includes('## Client Clarification Questions'));
  });

  it('invokes browser print for Print and PDF Export and handles missing or failing print support', () => {
    let calledCount = 0;
    const printResult = triggerBrowserPrint('print', () => {
      calledCount += 1;
    });
    assert.equal(printResult.success, true);
    assert.equal(calledCount, 1);

    const pdfResult = triggerBrowserPrint('pdf', () => {
      calledCount += 1;
    });
    assert.equal(pdfResult.success, true);
    assert.equal(calledCount, 2);
    assert.ok(pdfResult.message.includes('Save as PDF'));

    const thrownResult = triggerBrowserPrint('pdf', () => {
      throw new Error('Blocked');
    });
    assert.equal(thrownResult.success, false);
    assert.ok(thrownResult.message.includes('Copy brief'));

    const missingResult = triggerBrowserPrint('print');
    assert.equal(missingResult.success, false);
    assert.ok(missingResult.message.includes('unavailable'));
  });

  it('defines print CSS page-break rules and hides non-print chrome in App and PrintableBriefDocument', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    assert.ok(css.includes('@media print'));
    assert.ok(css.includes('@page'));
    assert.ok(css.includes('break-inside: avoid'));

    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    assert.ok(appSource.includes('print:hidden'));
    assert.ok(appSource.includes('<PrintableBriefDocument'));

    const printableSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PrintableBriefDocument.tsx'),
      'utf-8'
    );
    assert.ok(printableSource.includes('hidden print:block'));
    assert.ok(printableSource.includes('print-avoid-break'));
  });
});

