import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, CreditCard, Loader2 } from 'lucide-react';
import type { PublicUser, UsageSummary } from '../types/reqora';
import { apiFetch, isAllowedStripeRedirectUrl } from '../utils/apiClient';
import { isUserProActive } from '../utils/planHelpers';

interface PlanInfo {
  id: 'free' | 'pro';
  name: string;
  tagline: string;
  priceMonthlyUsd: number;
  billingCadence: string;
  monthlyAnalysisLimit: number | null;
  features: string[];
}

interface PricingViewProps {
  user: PublicUser | null;
  usage: UsageSummary | null;
  checkoutStatusNotice: string | null;
  onNavigateAuth: (mode: 'signin' | 'signup') => void;
  onNavigateDashboard: () => void;
}

export function PricingView({
  user,
  usage,
  checkoutStatusNotice,
  onNavigateAuth,
  onNavigateDashboard,
}: PricingViewProps) {
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState<boolean>(false);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);

  const loadPlans = async () => {
    setIsLoadingPlans(true);
    setLoadError(null);
    try {
      const res = await apiFetch('/api/plans');
      const data = (await res.json().catch(() => null)) as {
        plans?: PlanInfo[];
        stripeConfigured?: boolean;
      } | null;
      if (!res.ok || !data?.plans) {
        setLoadError('Unable to load pricing details right now.');
        return;
      }
      setPlans(data.plans);
      setStripeConfigured(Boolean(data.stripeConfigured));
    } catch {
      setLoadError('Unable to reach server to load plan details.');
    } finally {
      setIsLoadingPlans(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const userIsPro = user ? isUserProActive(user) : false;

  const handleUpgradeToPro = async () => {
    if (!user) {
      onNavigateAuth('signup');
      return;
    }

    setBillingError(null);
    setIsStartingCheckout(true);
    try {
      const res = await apiFetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'pro' }),
      });

      const body = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;

      if (!res.ok || !body?.url) {
        setBillingError(
          body?.error ?? 'Could not initiate Stripe Checkout. Check server billing configuration.'
        );
        return;
      }

      if (!isAllowedStripeRedirectUrl(body.url)) {
        setBillingError('Received an invalid Stripe checkout URL from server.');
        return;
      }

      window.location.assign(body.url);
    } catch {
      setBillingError('Network error while contacting /api/billing/checkout.');
    } finally {
      setIsStartingCheckout(false);
    }
  };

  const handleOpenPortal = async () => {
    setBillingError(null);
    setIsStartingCheckout(true);
    try {
      const res = await apiFetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const body = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !body?.url) {
        setBillingError(body?.error ?? 'Unable to open Stripe Customer Portal.');
        return;
      }
      if (!isAllowedStripeRedirectUrl(body.url)) {
        setBillingError('Received an invalid Stripe portal URL from server.');
        return;
      }
      window.location.assign(body.url);
    } catch {
      setBillingError('Network error while contacting /api/billing/portal.');
    } finally {
      setIsStartingCheckout(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="max-w-3xl space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#143D2B] tracking-tight">
          Transparent plans for requirement clarity
        </h1>
        <p className="text-sm sm:text-base text-[#435149] leading-relaxed">
          Start free with 3 saved live Gemini analyses per month, or upgrade to Pro for unlimited analyses and persistent project brief history via Stripe.
        </p>
      </section>

      {checkoutStatusNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#E5C98B] bg-[#FEF7E6] px-4 py-3 text-xs text-[#78350F]"
        >
          {checkoutStatusNotice}
        </div>
      )}

      {!isLoadingPlans && !stripeConfigured && (
        <div
          role="status"
          className="rounded-lg border border-[#DFDAD0] bg-white px-4 py-3.5 flex items-start gap-2.5 text-xs text-[#435149]"
        >
          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="font-semibold text-[#143D2B]">Stripe test-mode credentials not yet configured: </strong>
            Free accounts and saved analyses work normally. To enable real Stripe Checkout upgrades, set{' '}
            <code className="font-mono">STRIPE_SECRET_KEY</code>,{' '}
            <code className="font-mono">STRIPE_PRO_PRICE_ID</code>, and{' '}
            <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> in <code className="font-mono">.env.local</code>.
          </div>
        </div>
      )}

      {billingError && (
        <div
          role="alert"
          className="rounded-lg border border-[#E6B8B3] bg-[#FDF4F3] px-4 py-3 text-xs text-[#7F2318]"
        >
          {billingError}
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-[#E6B8B3] bg-[#FDF4F3] p-4 flex items-center justify-between gap-4 text-xs text-[#7F2318]"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadPlans}
            className="px-3 py-1.5 font-semibold text-white bg-[#143D2B] rounded-md cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {isLoadingPlans ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-72 rounded-lg border border-[#DFDAD0] bg-white animate-pulse" />
          <div className="h-72 rounded-lg border border-[#DFDAD0] bg-white animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {plans.map((plan) => {
            const isProCard = plan.id === 'pro';
            const isCurrentUserPlan =
              user && ((isProCard && userIsPro) || (!isProCard && !userIsPro));

            return (
              <section
                key={plan.id}
                aria-labelledby={`plan-${plan.id}`}
                className={`rounded-lg border bg-white p-6 flex flex-col justify-between gap-6 ${
                  isProCard ? 'border-[#143D2B]' : 'border-[#DFDAD0]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      <h2
                        id={`plan-${plan.id}`}
                        className="text-lg font-semibold text-[#143D2B]"
                      >
                        {plan.name}
                      </h2>
                      <p className="text-xs text-[#526058] mt-0.5">{plan.tagline}</p>
                    </div>
                    {isCurrentUserPlan && (
                      <span className="text-xs font-medium text-[#15803D] whitespace-nowrap shrink-0">
                        Current plan
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5 border-b border-[#EAE5DC] pb-4">
                    <span className="text-3xl font-semibold font-mono text-[#143D2B] tabular-nums">
                      ${plan.priceMonthlyUsd}
                    </span>
                    <span className="text-xs text-[#526058]">/ {plan.billingCadence}</span>
                  </div>

                  <ul className="space-y-2.5 text-sm text-[#313E37]">
                    {plan.features.map((feat, idx) => (
                      <li key={`${plan.id}-f-${idx}`} className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="text-xs sm:text-sm leading-relaxed">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#EAE5DC] space-y-2">
                  {!isProCard ? (
                    user ? (
                      <button
                        type="button"
                        onClick={onNavigateDashboard}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors cursor-pointer"
                      >
                        {usage && !usage.isUnlimited
                          ? `Open workspace (${usage.used}/${usage.limit} used this month)`
                          : 'Open workspace'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateAuth('signup')}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors cursor-pointer"
                      >
                        Create free account
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )
                  ) : userIsPro ? (
                    <button
                      type="button"
                      onClick={handleOpenPortal}
                      disabled={isStartingCheckout}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-[#143D2B] bg-[#EEF5F2] hover:bg-[#DFECE6] border border-[#B7D5C9] rounded-md transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isStartingCheckout ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                      )}
                      Manage Stripe subscription
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleUpgradeToPro}
                      disabled={isStartingCheckout}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isStartingCheckout ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          Starting Stripe Checkout...
                        </>
                      ) : user ? (
                        <>
                          <CreditCard className="w-4 h-4" aria-hidden="true" />
                          Upgrade to Pro with Stripe
                        </>
                      ) : (
                        <>
                          Sign up for Pro
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
