import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import {
  AnalyzeRequestSchema,
  FrontendAnalysisResultSchema,
  GeminiAnalysisResponseSchema,
  MAX_CLIENT_REQUEST_LENGTH,
  SignUpSchema,
} from '../src/lib/schemas.ts';
import {
  AnalysisServiceError,
  analyzeClientRequestWithGemini,
  classifyGeminiUpstreamError,
  parseAndValidateModelOutput,
  validateEvidenceStrict,
} from '../src/lib/analyzeService.ts';
import { ReqoraDatabase } from '../src/lib/db.ts';
import { hashPassword, verifyPassword } from '../src/lib/auth.ts';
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
import { createApiApp, getConfiguredApiKey, type ApiAppOptions } from '../server.ts';

async function withTestServer(
  options: ApiAppOptions,
  run: (baseUrl: string, db: ReqoraDatabase) => Promise<void>
) {
  const db = options.db ?? new ReqoraDatabase(':memory:');
  const app = createApiApp({
    freeMonthlyLimit: 10,
    getStripeConfig: () => ({
      secretKey: null,
      webhookSecret: null,
      proPriceId: null,
      appUrl: 'http://127.0.0.1:3000',
    }),
    ...options,
    db,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl, db);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (!options.db) {
      db.close();
    }
  }
}

async function signUpTestUser(
  baseUrl: string,
  email: string = 'builder@example.com',
  name: string = 'Test Builder',
  password: string = 'SecurePass123!'
) {
  const res = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, password }),
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as {
    user: { id: string; email: string; plan: string };
    token: string;
    usage: { used: number; limit: number | null; remaining: number | null };
  };
  return {
    ...body,
    cookieHeader: res.headers.get('set-cookie') ?? '',
  };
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

    assert.equal(
      SignUpSchema.safeParse({
        name: 'Alex',
        email: 'ALEX@Example.com',
        password: 'short',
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
    badData.requirements[0].evidence = 'Build a sleek website for my bakery';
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

describe('Express API Key & Protected Endpoint Behavior', () => {
  it('ignores blank or placeholder GEMINI_API_KEY values', () => {
    assert.equal(getConfiguredApiKey({}), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: '   ' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'paste_your_actual_key_here' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'your_actual_gemini_api_key' }), null);
    assert.equal(getConfiguredApiKey({ GEMINI_API_KEY: 'test-key-value' }), 'test-key-value');
  });

  it('reports geminiConfigured and stripeConfigured on GET /api/health without leaking secrets', async () => {
    await withTestServer({ getApiKey: () => null }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      const body = (await res.json()) as {
        status: string;
        geminiConfigured: boolean;
        stripeConfigured: boolean;
        freeMonthlyLimit: number;
      };
      assert.equal(body.status, 'ok');
      assert.equal(body.geminiConfigured, false);
      assert.equal(body.stripeConfigured, false);
    });

    await withTestServer({ getApiKey: () => 'fake-test-secret-do-not-leak' }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.equal(text.includes('fake-test-secret-do-not-leak'), false);
      const parsed = JSON.parse(text) as { geminiConfigured: boolean };
      assert.equal(parsed.geminiConfigured, true);
    });
  });

  it('returns 503 MISSING_API_KEY with demoAvailable=true when key is missing and never consumes quota', async () => {
    let called = false;
    await withTestServer(
      {
        getApiKey: () => null,
        analyzeFn: async () => {
          called = true;
          return BAKERY_MOCK_ANALYSIS;
        },
      },
      async (baseUrl, db) => {
        const auth = await signUpTestUser(baseUrl);
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`,
          },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(res.status, 503);
        const body = (await res.json()) as { code: string; demoAvailable: boolean };
        assert.equal(body.code, 'MISSING_API_KEY');
        assert.equal(body.demoAvailable, true);
        assert.equal(called, false);
        assert.equal(db.getMonthlyUsageCount(auth.user.id), 0);
      }
    );
  });

  it('returns 400 on malformed JSON or empty input and 404 JSON on unknown /api routes', async () => {
    await withTestServer({ getApiKey: () => 'test-key' }, async (baseUrl) => {
      const auth = await signUpTestUser(baseUrl);

      const badJsonRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
        body: '{invalid-json',
      });
      assert.equal(badJsonRes.status, 400);
      const badJsonBody = (await badJsonRes.json()) as { code: string };
      assert.equal(badJsonBody.code, 'MALFORMED_REQUEST_JSON');

      const blankRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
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

  it('returns validated AnalysisResult and savedAnalysis on success and safe error codes on failure', async () => {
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
        const auth = await signUpTestUser(baseUrl);
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`,
          },
          body: JSON.stringify({ requestText: `  ${BAKERY_EXAMPLE_REQUEST}  ` }),
        });
        assert.equal(res.status, 200);
        const bodyText = await res.text();
        assert.equal(bodyText.includes('fake-test-secret'), false);
        const payload = JSON.parse(bodyText) as {
          analysis: unknown;
          savedAnalysis: { id: string };
          usage: { used: number };
        };
        assert.equal(FrontendAnalysisResultSchema.safeParse(payload.analysis).success, true);
        assert.ok(payload.savedAnalysis.id);
        assert.equal(payload.usage.used, 1);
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
        const auth = await signUpTestUser(baseUrl, 'second@example.com');
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`,
          },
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

describe('SaaS Authentication, Authorization & Per-User Isolation', () => {
  it('hashes passwords with per-user salts using scrypt and verifies securely', () => {
    const h1 = hashPassword('MyTestPass123!');
    const h2 = hashPassword('MyTestPass123!');
    assert.notEqual(h1, h2);
    assert.equal(h1.includes('MyTestPass123!'), false);
    assert.equal(verifyPassword('MyTestPass123!', h1), true);
    assert.equal(verifyPassword('WrongPass123!', h1), false);
  });

  it('rejects unauthenticated access to protected routes and handles signup/signin/signout lifecycle', async () => {
    await withTestServer({ getApiKey: () => 'test-key' }, async (baseUrl) => {
      const protectedCalls = [
        fetch(`${baseUrl}/api/auth/me`),
        fetch(`${baseUrl}/api/analyses`),
        fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        }),
        fetch(`${baseUrl}/api/billing/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: 'pro' }),
        }),
        fetch(`${baseUrl}/api/billing/portal`, { method: 'POST' }),
      ];

      const responses = await Promise.all(protectedCalls);
      for (const res of responses) {
        assert.equal(res.status, 401);
      }

      const signedUp = await signUpTestUser(baseUrl, 'alice@example.com', 'Alice');
      assert.equal(signedUp.user.email, 'alice@example.com');
      assert.equal(signedUp.user.plan, 'free');

      // Duplicate signup rejected with 409
      const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Alice Two',
          email: 'ALICE@example.com',
          password: 'AnotherPassword1!',
        }),
      });
      assert.equal(dupRes.status, 409);

      // Wrong password rejected with 401
      const badLogin = await fetch(`${baseUrl}/api/auth/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', password: 'wrong' }),
      });
      assert.equal(badLogin.status, 401);

      // Valid sign-in succeeds and never returns passwordHash
      const goodLogin = await fetch(`${baseUrl}/api/auth/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', password: 'SecurePass123!' }),
      });
      assert.equal(goodLogin.status, 200);
      const loginText = await goodLogin.text();
      assert.equal(loginText.includes('passwordHash'), false);
      const loginBody = JSON.parse(loginText) as { token: string };

      // Cookie-authenticated mutation without CSRF header or matching Origin is blocked
      const rawCookie = signedUp.cookieHeader.split(';')[0];
      const csrfFail = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: rawCookie,
        },
        body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
      });
      assert.equal(csrfFail.status, 403);

      // Sign out invalidates token on server
      const signOutRes = await fetch(`${baseUrl}/api/auth/signout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginBody.token}` },
      });
      assert.equal(signOutRes.status, 200);

      const afterSignOut = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${loginBody.token}` },
      });
      assert.equal(afterSignOut.status, 401);
    });
  });

  it('enforces strict per-user isolation on saved analyses (list, get, patch, delete)', async () => {
    await withTestServer(
      {
        getApiKey: () => 'fake-test-secret',
        analyzeFn: async () => BAKERY_MOCK_ANALYSIS,
      },
      async (baseUrl) => {
        const userA = await signUpTestUser(baseUrl, 'owner@example.com', 'Owner A');
        const userB = await signUpTestUser(baseUrl, 'other@example.com', 'User B');

        // User A creates an analysis
        const createRes = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userA.token}`,
          },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(createRes.status, 200);
        const created = (await createRes.json()) as { savedAnalysis: { id: string } };
        const analysisId = created.savedAnalysis.id;

        // User B list is empty
        const listB = await fetch(`${baseUrl}/api/analyses`, {
          headers: { Authorization: `Bearer ${userB.token}` },
        });
        assert.equal(listB.status, 200);
        const listBJson = (await listB.json()) as { analyses: unknown[] };
        assert.equal(listBJson.analyses.length, 0);

        // User B cannot GET, PATCH, or DELETE User A's analysis
        const getB = await fetch(`${baseUrl}/api/analyses/${analysisId}`, {
          headers: { Authorization: `Bearer ${userB.token}` },
        });
        assert.equal(getB.status, 404);

        const patchB = await fetch(`${baseUrl}/api/analyses/${analysisId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userB.token}`,
          },
          body: JSON.stringify({
            brief: { ...BAKERY_MOCK_ANALYSIS.brief, objective: 'Tampered objective' },
            checklist: BAKERY_MOCK_ANALYSIS.checklist,
          }),
        });
        assert.equal(patchB.status, 404);

        const deleteB = await fetch(`${baseUrl}/api/analyses/${analysisId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userB.token}` },
        });
        assert.equal(deleteB.status, 404);

        // User A CAN update and delete their own analysis
        const patchA = await fetch(`${baseUrl}/api/analyses/${analysisId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userA.token}`,
          },
          body: JSON.stringify({
            brief: { ...BAKERY_MOCK_ANALYSIS.brief, objective: 'Updated owner objective' },
            checklist: BAKERY_MOCK_ANALYSIS.checklist,
          }),
        });
        assert.equal(patchA.status, 200);
        const patchedA = (await patchA.json()) as {
          savedAnalysis: { editedBrief: { objective: string } };
        };
        assert.equal(patchedA.savedAnalysis.editedBrief.objective, 'Updated owner objective');

        const deleteA = await fetch(`${baseUrl}/api/analyses/${analysisId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userA.token}` },
        });
        assert.equal(deleteA.status, 200);
      }
    );
  });
});

describe('Free Plan Usage Limits & Stripe Billing Webhooks', () => {
  it('enforces server-side Free plan monthly usage limit and lifts limit for Pro users', async () => {
    let analyzeCalls = 0;
    await withTestServer(
      {
        freeMonthlyLimit: 2,
        getApiKey: () => 'fake-test-secret',
        analyzeFn: async () => {
          analyzeCalls += 1;
          return BAKERY_MOCK_ANALYSIS;
        },
      },
      async (baseUrl, db) => {
        const user = await signUpTestUser(baseUrl, 'quota@example.com');

        // 1st and 2nd succeed
        for (let i = 1; i <= 2; i += 1) {
          const res = await fetch(`${baseUrl}/api/analyze`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${user.token}`,
            },
            body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
          });
          assert.equal(res.status, 200);
        }
        assert.equal(analyzeCalls, 2);

        // 3rd blocked before calling Gemini
        const blocked = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(blocked.status, 403);
        const blockedJson = (await blocked.json()) as {
          code: string;
          upgradeRequired: boolean;
          demoAvailable: boolean;
        };
        assert.equal(blockedJson.code, 'PLAN_LIMIT_REACHED');
        assert.equal(blockedJson.upgradeRequired, true);
        assert.equal(blockedJson.demoAvailable, true);
        assert.equal(analyzeCalls, 2);

        // Upgrade user to active Pro subscription -> 3rd succeeds
        db.updateUserSubscription({
          userId: user.user.id,
          plan: 'pro',
          subscriptionStatus: 'active',
          currentPeriodEnd: null,
        });

        const proRes = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ requestText: BAKERY_EXAMPLE_REQUEST }),
        });
        assert.equal(proRes.status, 200);
        const proBody = (await proRes.json()) as { usage: { isUnlimited: boolean } };
        assert.equal(proBody.usage.isUnlimited, true);
        assert.equal(analyzeCalls, 3);
      }
    );
  });

  it('refuses to fake Stripe Checkout when credentials are missing and returns real checkout URL when configured', async () => {
    await withTestServer(
      {
        getStripeConfig: () => ({
          secretKey: null,
          webhookSecret: null,
          proPriceId: null,
          appUrl: 'http://127.0.0.1:3000',
        }),
      },
      async (baseUrl) => {
        const user = await signUpTestUser(baseUrl, 'billing@example.com');
        const res = await fetch(`${baseUrl}/api/billing/checkout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ plan: 'pro' }),
        });
        assert.equal(res.status, 503);
        const body = (await res.json()) as { code: string };
        assert.equal(body.code, 'STRIPE_NOT_CONFIGURED');
      }
    );

    await withTestServer(
      {
        getStripeConfig: () => ({
          secretKey: 'sk_test_placeholder',
          webhookSecret: 'whsec_test_placeholder',
          proPriceId: 'price_test_pro',
          appUrl: 'http://127.0.0.1:3000',
        }),
        createStripeAdapter: () => ({
          createCustomer: async () => ({ id: 'cus_test_123' }),
          createCheckoutSession: async () => ({
            url: 'https://checkout.stripe.com/c/pay/cs_test_123',
          }),
          createPortalSession: async () => ({
            url: 'https://billing.stripe.com/p/session/bps_test_123',
          }),
        }),
      },
      async (baseUrl) => {
        const user = await signUpTestUser(baseUrl, 'procheckout@example.com');
        const checkoutRes = await fetch(`${baseUrl}/api/billing/checkout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ plan: 'pro' }),
        });
        assert.equal(checkoutRes.status, 200);
        const checkoutBody = (await checkoutRes.json()) as { url: string };
        assert.equal(checkoutBody.url, 'https://checkout.stripe.com/c/pay/cs_test_123');
      }
    );
  });

  it('verifies Stripe webhook HMAC signatures, prevents replay, and updates user subscription state safely', async () => {
    const testWebhookSecret = 'whsec_test_reqora_webhook_secret_only';
    const stripeHelper = new Stripe('sk_test_reqora_helper');

    await withTestServer(
      {
        getStripeConfig: () => ({
          secretKey: 'sk_test_reqora_helper',
          webhookSecret: testWebhookSecret,
          proPriceId: 'price_test_pro',
          appUrl: 'http://127.0.0.1:3000',
        }),
      },
      async (baseUrl, db) => {
        const user = await signUpTestUser(baseUrl, 'webhook@example.com');

        // Missing signature -> 400
        const missingSig = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: 'evt_missing', type: 'checkout.session.completed' }),
        });
        assert.equal(missingSig.status, 400);

        // Invalid signature -> 400
        const badSig = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'stripe-signature': 't=123,v1=invalid_hmac',
          },
          body: JSON.stringify({ id: 'evt_bad', type: 'checkout.session.completed' }),
        });
        assert.equal(badSig.status, 400);

        // Valid signed checkout.session.completed upgrades user to Pro
        const checkoutPayload = JSON.stringify({
          id: 'evt_checkout_1',
          object: 'event',
          type: 'checkout.session.completed',
          data: {
            object: {
              id: 'cs_test_1',
              object: 'checkout.session',
              mode: 'subscription',
              payment_status: 'paid',
              client_reference_id: user.user.id,
              customer: 'cus_test_webhook_1',
              subscription: 'sub_test_webhook_1',
              metadata: { userId: user.user.id },
            },
          },
        });

        const checkoutSig = stripeHelper.webhooks.generateTestHeaderString({
          payload: checkoutPayload,
          secret: testWebhookSecret,
        });

        const validRes = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'stripe-signature': checkoutSig,
          },
          body: checkoutPayload,
        });
        assert.equal(validRes.status, 200);
        assert.equal(db.getUserById(user.user.id)?.plan, 'pro');
        assert.equal(db.getUserById(user.user.id)?.subscriptionStatus, 'active');

        // Duplicate event ID is handled idempotently
        const duplicateRes = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'stripe-signature': checkoutSig,
          },
          body: checkoutPayload,
        });
        assert.equal(duplicateRes.status, 200);
        const dupBody = (await duplicateRes.json()) as { duplicate?: boolean };
        assert.equal(dupBody.duplicate, true);

        // Valid signed customer.subscription.deleted downgrades back to Free
        const canceledPayload = JSON.stringify({
          id: 'evt_sub_deleted_1',
          object: 'event',
          type: 'customer.subscription.deleted',
          data: {
            object: {
              id: 'sub_test_webhook_1',
              object: 'subscription',
              customer: 'cus_test_webhook_1',
              status: 'canceled',
              metadata: { userId: user.user.id },
            },
          },
        });
        const cancelSig = stripeHelper.webhooks.generateTestHeaderString({
          payload: canceledPayload,
          secret: testWebhookSecret,
        });

        const cancelRes = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'stripe-signature': cancelSig,
          },
          body: canceledPayload,
        });
        assert.equal(cancelRes.status, 200);
        assert.equal(db.getUserById(user.user.id)?.plan, 'free');
        assert.equal(db.getUserById(user.user.id)?.subscriptionStatus, 'canceled');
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

  it('returns HTTP 429 with safe user-facing message from POST /api/analyze on quota errors and does not consume quota', async () => {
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
      async (baseUrl, db) => {
        const auth = await signUpTestUser(baseUrl, 'quotaratelimit@example.com');
        const res = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`,
          },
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
        assert.equal(db.getMonthlyUsageCount(auth.user.id), 0);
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

    assert.equal(callCount, 2);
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
