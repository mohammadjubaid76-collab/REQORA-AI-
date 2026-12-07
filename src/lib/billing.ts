import Stripe from 'stripe';
import type { PlanTier, SubscriptionStatus } from '../types/reqora.ts';
import { FREE_MONTHLY_ANALYSIS_LIMIT } from './db.ts';

export interface StripeServerConfig {
  secretKey: string | null;
  webhookSecret: string | null;
  proPriceId: string | null;
  appUrl: string;
}

export interface PlanCatalogEntry {
  id: PlanTier;
  name: string;
  tagline: string;
  priceMonthlyUsd: number;
  billingCadence: string;
  monthlyAnalysisLimit: number | null;
  features: string[];
}

export const PLAN_CATALOG: PlanCatalogEntry[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'For solo builders & early scoping',
    priceMonthlyUsd: 0,
    billingCadence: 'per month',
    monthlyAnalysisLimit: FREE_MONTHLY_ANALYSIS_LIMIT,
    features: [
      `${FREE_MONTHLY_ANALYSIS_LIMIT} live Gemini analyses per month`,
      'Verbatim evidence verification on every quote',
      'Saved analysis history & brief editing',
      'Copy, Print, PDF Export & Markdown download',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For active agencies & product teams',
    priceMonthlyUsd: 19,
    billingCadence: 'per month',
    monthlyAnalysisLimit: null,
    features: [
      'Unlimited live Gemini analyses',
      'Persistent workspace history across all client projects',
      'Editable confirmed-only briefs & deliverables checklists',
      'Priority Stripe Billing Portal self-service',
    ],
  },
];

function cleanEnvValue(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (
    !trimmed ||
    trimmed.startsWith('paste_') ||
    trimmed.startsWith('your_') ||
    trimmed === 'changeme'
  ) {
    return null;
  }
  return trimmed;
}

export function getStripeServerConfig(env: NodeJS.ProcessEnv = process.env): StripeServerConfig {
  const appUrlRaw = cleanEnvValue(env.APP_URL) ?? 'http://localhost:3000';
  const appUrl = appUrlRaw.replace(/\/+$/, '');

  return {
    secretKey: cleanEnvValue(env.STRIPE_SECRET_KEY),
    webhookSecret: cleanEnvValue(env.STRIPE_WEBHOOK_SECRET),
    proPriceId: cleanEnvValue(env.STRIPE_PRO_PRICE_ID),
    appUrl,
  };
}

export function isStripeCheckoutConfigured(config: StripeServerConfig): boolean {
  return Boolean(config.secretKey && config.proPriceId);
}

export function createStripeClient(secretKey: string): Stripe {
  return new Stripe(secretKey);
}

export function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string,
  webhookSecret: string
): Stripe.Event {
  // Construct event validates HMAC-SHA256 signature and timestamp tolerance offline.
  return Stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
}

export interface SubscriptionTransition {
  userId?: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  plan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: string | null;
}

function mapStripeStatusToPlan(stripeStatus: string): {
  plan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
} {
  switch (stripeStatus) {
    case 'active':
      return { plan: 'pro', subscriptionStatus: 'active' };
    case 'trialing':
      return { plan: 'pro', subscriptionStatus: 'trialing' };
    case 'past_due':
      return { plan: 'free', subscriptionStatus: 'past_due' };
    case 'canceled':
    case 'incomplete_expired':
    case 'unpaid':
    case 'paused':
      return { plan: 'free', subscriptionStatus: 'canceled' };
    default:
      return { plan: 'free', subscriptionStatus: 'inactive' };
  }
}

function toIsoFromUnix(unixSeconds: number | null | undefined): string | null {
  if (typeof unixSeconds !== 'number' || !Number.isFinite(unixSeconds) || unixSeconds <= 0) {
    return null;
  }
  return new Date(unixSeconds * 1000).toISOString();
}

export function resolveStripeWebhookTransition(
  event: Stripe.Event
): SubscriptionTransition | null {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode !== 'subscription') {
        return null;
      }

      const userId =
        session.client_reference_id || session.metadata?.userId || undefined;
      const stripeCustomerId =
        typeof session.customer === 'string'
          ? session.customer
          : session.customer?.id ?? null;
      const stripeSubscriptionId =
        typeof session.subscription === 'string'
          ? session.subscription
          : session.subscription?.id ?? null;

      if (session.payment_status === 'unpaid') {
        return {
          userId,
          stripeCustomerId,
          stripeSubscriptionId,
          plan: 'free',
          subscriptionStatus: 'past_due',
          currentPeriodEnd: null,
        };
      }

      return {
        userId,
        stripeCustomerId,
        stripeSubscriptionId,
        plan: 'pro',
        subscriptionStatus: 'active',
        currentPeriodEnd: null,
      };
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription & {
        current_period_end?: number;
      };
      const stripeCustomerId =
        typeof sub.customer === 'string' ? sub.customer : sub.customer?.id ?? null;
      const userId = sub.metadata?.userId || undefined;
      const mapped = mapStripeStatusToPlan(sub.status);

      const itemPeriodEnd = sub.items?.data?.[0]?.current_period_end;
      const periodEndIso = toIsoFromUnix(sub.current_period_end ?? itemPeriodEnd);

      return {
        userId,
        stripeCustomerId,
        stripeSubscriptionId: sub.id,
        plan: mapped.plan,
        subscriptionStatus: mapped.subscriptionStatus,
        currentPeriodEnd: periodEndIso,
      };
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const stripeCustomerId =
        typeof sub.customer === 'string' ? sub.customer : sub.customer?.id ?? null;
      const userId = sub.metadata?.userId || undefined;

      return {
        userId,
        stripeCustomerId,
        stripeSubscriptionId: sub.id,
        plan: 'free',
        subscriptionStatus: 'canceled',
        currentPeriodEnd: null,
      };
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | { id: string } | null;
      };
      const stripeCustomerId =
        typeof invoice.customer === 'string'
          ? invoice.customer
          : invoice.customer?.id ?? null;
      const stripeSubscriptionId =
        typeof invoice.subscription === 'string'
          ? invoice.subscription
          : invoice.subscription?.id ?? null;

      if (!stripeCustomerId && !stripeSubscriptionId) {
        return null;
      }

      return {
        stripeCustomerId,
        stripeSubscriptionId,
        plan: 'free',
        subscriptionStatus: 'past_due',
        currentPeriodEnd: null,
      };
    }

    default:
      return null;
  }
}
