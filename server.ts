import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type Stripe from 'stripe';
import {
  clearSessionCookie,
  computeSessionExpiry,
  extractAuthToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  passesCookieCsrfCheck,
  setSessionCookie,
  verifyPassword,
} from './src/lib/auth.ts';
import {
  createStripeClient,
  getStripeServerConfig,
  isStripeCheckoutConfigured,
  PLAN_CATALOG,
  resolveStripeWebhookTransition,
  verifyStripeWebhookSignature,
  type StripeServerConfig,
} from './src/lib/billing.ts';
import {
  DatabaseConflictError,
  FREE_MONTHLY_ANALYSIS_LIMIT,
  getBillingMonth,
  isUserProActive,
  PlanLimitError,
  ReqoraDatabase,
  resolveDatabasePath,
  toPublicUser,
  type InternalUserRecord,
} from './src/lib/db.ts';
import {
  AnalyzeRequestSchema,
  CreateCheckoutSchema,
  SignInSchema,
  SignUpSchema,
  UpdateAnalysisSchema,
} from './src/lib/schemas.ts';
import {
  AnalysisServiceError,
  analyzeClientRequestWithGemini,
} from './src/lib/analyzeService.ts';
import type { AnalysisResult } from './src/types/reqora.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local first (if present), then .env
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;

export function getConfiguredApiKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.GEMINI_API_KEY?.trim();
  if (
    !raw ||
    raw === 'paste_your_actual_key_here' ||
    raw === 'your_actual_gemini_api_key'
  ) {
    return null;
  }
  return raw;
}

export interface StripeClientAdapter {
  createCustomer: (params: { email: string; name: string; userId: string }) => Promise<{ id: string }>;
  createCheckoutSession: (params: {
    customerId: string;
    priceId: string;
    userId: string;
    successUrl: string;
    cancelUrl: string;
  }) => Promise<{ url: string | null }>;
  createPortalSession: (params: {
    customerId: string;
    returnUrl: string;
  }) => Promise<{ url: string }>;
}

function createDefaultStripeAdapter(secretKey: string): StripeClientAdapter {
  const client = createStripeClient(secretKey);
  return {
    createCustomer: async ({ email, name, userId }) => {
      const customer = await client.customers.create({
        email,
        name,
        metadata: { userId },
      });
      return { id: customer.id };
    },
    createCheckoutSession: async ({
      customerId,
      priceId,
      userId,
      successUrl,
      cancelUrl,
    }) => {
      const session = await client.checkout.sessions.create({
        mode: 'subscription',
        customer: customerId,
        client_reference_id: userId,
        line_items: [{ price: priceId, quantity: 1 }],
        metadata: { userId },
        subscription_data: {
          metadata: { userId },
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
      });
      return { url: session.url };
    },
    createPortalSession: async ({ customerId, returnUrl }) => {
      const session = await client.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      return { url: session.url };
    },
  };
}

export interface ApiAppOptions {
  db?: ReqoraDatabase;
  getApiKey?: () => string | null;
  analyzeFn?: (requestText: string, apiKey: string) => Promise<AnalysisResult>;
  freeMonthlyLimit?: number;
  getStripeConfig?: () => StripeServerConfig;
  createStripeAdapter?: (secretKey: string) => StripeClientAdapter;
  verifyWebhookFn?: (
    rawBody: Buffer,
    signatureHeader: string,
    webhookSecret: string
  ) => Stripe.Event;
}

interface AuthenticatedRequest extends express.Request {
  authUser?: InternalUserRecord;
  authTokenHash?: string;
}

export function createApiApp(options: ApiAppOptions = {}) {
  const db = options.db ?? new ReqoraDatabase(resolveDatabasePath());
  const getApiKey = options.getApiKey ?? (() => getConfiguredApiKey());
  const analyzeFn = options.analyzeFn ?? analyzeClientRequestWithGemini;
  const freeMonthlyLimit = options.freeMonthlyLimit ?? FREE_MONTHLY_ANALYSIS_LIMIT;
  const getStripeConfig = options.getStripeConfig ?? (() => getStripeServerConfig());
  const makeStripeAdapter = options.createStripeAdapter ?? createDefaultStripeAdapter;
  const verifyWebhook = options.verifyWebhookFn ?? verifyStripeWebhookSignature;

  const app = express();
  app.set('trust proxy', 1);

  // Stripe webhook MUST receive raw unparsed bytes for HMAC signature verification.
  app.post(
    '/api/billing/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req, res) => {
      const stripeConfig = getStripeConfig();
      if (!stripeConfig.webhookSecret) {
        res.status(503).json({
          error:
            'STRIPE_WEBHOOK_SECRET is not configured on the server. Add it to .env.local to process Stripe webhooks.',
          code: 'STRIPE_WEBHOOK_NOT_CONFIGURED',
        });
        return;
      }

      const signatureHeader = req.get('stripe-signature');
      if (!signatureHeader) {
        res.status(400).json({
          error: 'Missing stripe-signature header.',
          code: 'INVALID_WEBHOOK_SIGNATURE',
        });
        return;
      }

      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({
          error: 'Webhook payload must be raw JSON bytes.',
          code: 'INVALID_WEBHOOK_PAYLOAD',
        });
        return;
      }

      let event: Stripe.Event;
      try {
        event = verifyWebhook(req.body, signatureHeader, stripeConfig.webhookSecret);
      } catch {
        res.status(400).json({
          error: 'Stripe webhook signature verification failed.',
          code: 'INVALID_WEBHOOK_SIGNATURE',
        });
        return;
      }

      const isNewEvent = db.recordWebhookEventIfNew(event.id, event.type);
      if (!isNewEvent) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }

      const transition = resolveStripeWebhookTransition(event);
      if (transition) {
        db.updateUserSubscription(transition);
      }

      res.status(200).json({ received: true });
    }
  );

  app.use(express.json({ limit: '256kb' }));

  // Handle malformed JSON request bodies cleanly
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({
          error: 'Request body must be valid JSON.',
          code: 'MALFORMED_REQUEST_JSON',
          demoAvailable: false,
        });
        return;
      }
      next(err);
    }
  );

  const requireAuth: express.RequestHandler = (req, res, next) => {
    const { token, source } = extractAuthToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Authentication required. Please sign in to continue.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    const isMutation =
      req.method === 'POST' ||
      req.method === 'PUT' ||
      req.method === 'PATCH' ||
      req.method === 'DELETE';

    if (source === 'cookie' && isMutation && !passesCookieCsrfCheck(req)) {
      res.status(403).json({
        error: 'Request origin verification failed.',
        code: 'CSRF_CHECK_FAILED',
      });
      return;
    }

    const tokenHash = hashSessionToken(token);
    const user = db.getSessionUser(tokenHash);
    if (!user) {
      res.status(401).json({
        error: 'Your session has expired or is invalid. Please sign in again.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    (req as AuthenticatedRequest).authUser = user;
    (req as AuthenticatedRequest).authTokenHash = tokenHash;
    next();
  };

  // Public health & pricing endpoints
  app.get('/api/health', (_req, res) => {
    const stripeConfig = getStripeConfig();
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(getApiKey()),
      stripeConfigured: isStripeCheckoutConfigured(stripeConfig),
      freeMonthlyLimit,
    });
  });

  app.get('/api/plans', (_req, res) => {
    const stripeConfig = getStripeConfig();
    res.json({
      plans: PLAN_CATALOG.map((plan) =>
        plan.id === 'free'
          ? {
              ...plan,
              monthlyAnalysisLimit: freeMonthlyLimit,
              features: [
                `${freeMonthlyLimit} live Gemini analyses per month`,
                ...plan.features.slice(1),
              ],
            }
          : plan
      ),
      stripeConfigured: isStripeCheckoutConfigured(stripeConfig),
      freeMonthlyLimit,
    });
  });

  // Authentication endpoints
  app.post('/api/auth/signup', (req, res) => {
    const parsed = SignUpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid sign-up details.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    try {
      const passwordHash = hashPassword(parsed.data.password);
      const user = db.createUser({
        email: parsed.data.email,
        name: parsed.data.name,
        passwordHash,
      });

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      db.createSession(user.id, tokenHash, computeSessionExpiry());
      setSessionCookie(req, res, rawToken);

      const usage = db.getUsageSummaryForUser(user, user.id, freeMonthlyLimit);
      res.status(201).json({ user, usage, token: rawToken });
    } catch (err: unknown) {
      if (err instanceof DatabaseConflictError) {
        res.status(409).json({
          error: err.message,
          code: 'EMAIL_EXISTS',
        });
        return;
      }
      console.error('Unexpected /api/auth/signup error');
      res.status(500).json({
        error: 'Unable to create account right now. Please retry.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/auth/signin', (req, res) => {
    const parsed = SignInSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid sign-in credentials.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const existing = db.getUserByEmail(parsed.data.email);
    if (!existing || !verifyPassword(parsed.data.password, existing.passwordHash)) {
      res.status(401).json({
        error: 'Incorrect email or password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    db.createSession(existing.id, tokenHash, computeSessionExpiry());
    setSessionCookie(req, res, rawToken);

    const publicUser = toPublicUser(existing);
    const usage = db.getUsageSummaryForUser(publicUser, existing.id, freeMonthlyLimit);
    res.status(200).json({ user: publicUser, usage, token: rawToken });
  });

  app.post('/api/auth/signout', (req, res) => {
    const { token } = extractAuthToken(req);
    if (token) {
      db.deleteSession(hashSessionToken(token));
    }
    clearSessionCookie(req, res);
    res.status(200).json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const publicUser = toPublicUser(user);
    const usage = db.getUsageSummaryForUser(publicUser, user.id, freeMonthlyLimit);
    const stripeConfig = getStripeConfig();
    res.status(200).json({
      user: publicUser,
      usage,
      stripeConfigured: isStripeCheckoutConfigured(stripeConfig),
    });
  });

  // Protected analysis generation & persistence
  app.post('/api/analyze', requireAuth, async (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;

    try {
      const parsed = AnalyzeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        const message =
          parsed.error.issues[0]?.message ?? 'Invalid client request payload.';
        res.status(400).json({
          error: message,
          code: 'INVALID_INPUT',
          demoAvailable: false,
        });
        return;
      }

      const billingMonth = getBillingMonth();
      const usedBefore = db.getMonthlyUsageCount(user.id, billingMonth);
      if (!isUserProActive(user) && usedBefore >= freeMonthlyLimit) {
        res.status(403).json({
          error: `Free plan monthly limit reached (${usedBefore}/${freeMonthlyLimit} live analyses used this month). Upgrade to Pro for unlimited analyses, or run Demo Mode.`,
          code: 'PLAN_LIMIT_REACHED',
          upgradeRequired: true,
          demoAvailable: true,
        });
        return;
      }

      const apiKey = getApiKey();
      if (!apiKey) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is missing. Add GEMINI_API_KEY to .env.local in the project root and restart the development server, or run Demo Mode with sample data.',
          code: 'MISSING_API_KEY',
          demoAvailable: true,
        });
        return;
      }

      const result = await analyzeFn(parsed.data.requestText, apiKey);

      const { savedAnalysis, usage } = db.createAnalysisWithUsage({
        userId: user.id,
        requestText: parsed.data.requestText,
        analysis: result,
        freeLimit: freeMonthlyLimit,
        billingMonth,
      });

      res.status(200).json({
        analysis: result,
        savedAnalysis,
        usage,
      });
    } catch (err: unknown) {
      if (err instanceof PlanLimitError) {
        res.status(403).json({
          error: err.message,
          code: 'PLAN_LIMIT_REACHED',
          upgradeRequired: true,
          demoAvailable: true,
        });
        return;
      }

      if (err instanceof AnalysisServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          demoAvailable: err.demoAvailable,
        });
        return;
      }

      console.error('Unexpected /api/analyze error code: INTERNAL_ERROR');
      res.status(500).json({
        error: 'An unexpected server error occurred. Please retry or try Demo Mode.',
        code: 'INTERNAL_ERROR',
        demoAvailable: true,
      });
    }
  });

  app.get('/api/analyses', requireAuth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const analyses = db.listAnalysesForUser(user.id);
    res.status(200).json({ analyses });
  });

  app.get('/api/analyses/:id', requireAuth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const analysisId = String(req.params.id || '').trim();
    if (!analysisId) {
      res.status(400).json({ error: 'Analysis ID is required.', code: 'INVALID_INPUT' });
      return;
    }

    const record = db.getAnalysisByIdForUser(analysisId, user.id);
    if (!record) {
      res.status(404).json({
        error: 'Analysis not found.',
        code: 'NOT_FOUND',
      });
      return;
    }

    res.status(200).json({ savedAnalysis: record });
  });

  app.patch('/api/analyses/:id', requireAuth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const analysisId = String(req.params.id || '').trim();
    if (!analysisId) {
      res.status(400).json({ error: 'Analysis ID is required.', code: 'INVALID_INPUT' });
      return;
    }

    const parsed = UpdateAnalysisSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid brief update payload.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const updated = db.updateAnalysisForUser(analysisId, user.id, parsed.data);
    if (!updated) {
      res.status(404).json({
        error: 'Analysis not found.',
        code: 'NOT_FOUND',
      });
      return;
    }

    res.status(200).json({ savedAnalysis: updated });
  });

  app.delete('/api/analyses/:id', requireAuth, (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const analysisId = String(req.params.id || '').trim();
    if (!analysisId) {
      res.status(400).json({ error: 'Analysis ID is required.', code: 'INVALID_INPUT' });
      return;
    }

    const deleted = db.deleteAnalysisForUser(analysisId, user.id);
    if (!deleted) {
      res.status(404).json({
        error: 'Analysis not found.',
        code: 'NOT_FOUND',
      });
      return;
    }

    res.status(200).json({ deleted: true });
  });

  // Protected Stripe Billing Checkout & Customer Portal
  app.post('/api/billing/checkout', requireAuth, async (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const parsed = CreateCheckoutSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid plan selection.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (isUserProActive(user)) {
      res.status(400).json({
        error: 'Your Pro subscription is already active. Use Manage Billing to update your plan.',
        code: 'ALREADY_SUBSCRIBED',
      });
      return;
    }

    const stripeConfig = getStripeConfig();
    if (!isStripeCheckoutConfigured(stripeConfig)) {
      res.status(503).json({
        error:
          'Stripe test-mode billing is not configured on the server. Add STRIPE_SECRET_KEY and STRIPE_PRO_PRICE_ID in .env.local and restart the server.',
        code: 'STRIPE_NOT_CONFIGURED',
      });
      return;
    }

    try {
      const stripe = makeStripeAdapter(stripeConfig.secretKey!);
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.createCustomer({
          email: user.email,
          name: user.name,
          userId: user.id,
        });
        customerId = customer.id;
        db.setStripeCustomerId(user.id, customerId);
      }

      const session = await stripe.createCheckoutSession({
        customerId,
        priceId: stripeConfig.proPriceId!,
        userId: user.id,
        successUrl: `${stripeConfig.appUrl}/account?checkout=success`,
        cancelUrl: `${stripeConfig.appUrl}/pricing?checkout=canceled`,
      });

      if (!session.url) {
        res.status(502).json({
          error: 'Stripe did not return a checkout URL.',
          code: 'STRIPE_SESSION_ERROR',
        });
        return;
      }

      res.status(200).json({ url: session.url });
    } catch {
      console.error('Stripe checkout creation failed');
      res.status(502).json({
        error: 'Unable to start Stripe Checkout right now. Verify your Stripe test credentials and retry.',
        code: 'STRIPE_UPSTREAM_ERROR',
      });
    }
  });

  app.post('/api/billing/portal', requireAuth, async (req, res) => {
    const user = (req as AuthenticatedRequest).authUser!;
    const stripeConfig = getStripeConfig();

    if (!stripeConfig.secretKey) {
      res.status(503).json({
        error:
          'Stripe billing portal is not configured. Add STRIPE_SECRET_KEY to .env.local and restart the server.',
        code: 'STRIPE_NOT_CONFIGURED',
      });
      return;
    }

    if (!user.stripeCustomerId) {
      res.status(400).json({
        error: 'No Stripe customer record exists for this account yet. Subscribe to Pro first.',
        code: 'NO_STRIPE_CUSTOMER',
      });
      return;
    }

    try {
      const stripe = makeStripeAdapter(stripeConfig.secretKey);
      const session = await stripe.createPortalSession({
        customerId: user.stripeCustomerId,
        returnUrl: `${stripeConfig.appUrl}/account`,
      });
      res.status(200).json({ url: session.url });
    } catch {
      console.error('Stripe portal creation failed');
      res.status(502).json({
        error: 'Unable to open Stripe Billing Portal right now. Please try again later.',
        code: 'STRIPE_UPSTREAM_ERROR',
      });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API route not found.',
      code: 'NOT_FOUND',
      demoAvailable: false,
    });
  });

  return app;
}

export async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  return httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Reqora AI server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectEntry = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(__filename);
  } catch {
    return false;
  }
})();

if (isDirectEntry) {
  startServer();
}
