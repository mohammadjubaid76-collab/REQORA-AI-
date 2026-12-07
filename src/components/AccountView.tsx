import { useState } from 'react';
import { CreditCard, Loader2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { PublicUser, UsageSummary } from '../types/reqora';
import { apiFetch, isAllowedStripeRedirectUrl } from '../utils/apiClient';
import { isUserProActive } from '../utils/planHelpers';

interface AccountViewProps {
  user: PublicUser;
  usage: UsageSummary;
  stripeConfigured: boolean;
  checkoutNotice: string | null;
  onRefreshAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigatePricing: () => void;
  onNavigateDashboard: () => void;
}

export function AccountView({
  user,
  usage,
  stripeConfigured,
  checkoutNotice,
  onRefreshAccount,
  onSignOut,
  onNavigatePricing,
  onNavigateDashboard,
}: AccountViewProps) {
  const [busyAction, setBusyAction] = useState<'checkout' | 'portal' | 'refresh' | 'signout' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const proActive = isUserProActive(user);
  const usagePercent =
    usage.limit && usage.limit > 0
      ? Math.min(100, Math.round((usage.used / usage.limit) * 100))
      : 0;

  const handleCheckout = async () => {
    setError(null);
    setBusyAction('checkout');
    try {
      const res = await apiFetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'pro' }),
      });
      const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !body?.url) {
        setError(body?.error ?? 'Unable to open Stripe Checkout.');
        return;
      }
      if (!isAllowedStripeRedirectUrl(body.url)) {
        setError('Invalid Stripe checkout URL returned.');
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError('Failed to contact billing service.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePortal = async () => {
    setError(null);
    setBusyAction('portal');
    try {
      const res = await apiFetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !body?.url) {
        setError(body?.error ?? 'Unable to open Stripe Billing Portal.');
        return;
      }
      if (!isAllowedStripeRedirectUrl(body.url)) {
        setError('Invalid Stripe portal URL returned.');
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError('Failed to contact billing portal.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefresh = async () => {
    setError(null);
    setBusyAction('refresh');
    try {
      await onRefreshAccount();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOutClick = async () => {
    setBusyAction('signout');
    try {
      await onSignOut();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#143D2B] tracking-tight">
            Account & Billing
          </h1>
          <p className="text-xs sm:text-sm text-[#526058] mt-1">
            Manage your session, monthly live Gemini quota, and Stripe subscription.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateDashboard}
          className="px-4 py-2 text-xs font-semibold text-[#143D2B] bg-[#F3EFE4] hover:bg-[#E7E1D2] border border-[#D9D2C3] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Back to workspace
        </button>
      </div>

      {checkoutNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#B7DFC5] bg-[#F2FBF5] px-4 py-3 text-xs text-[#14532D] flex items-center justify-between gap-3"
        >
          <span>{checkoutNotice}</span>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh status
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[#E6B8B3] bg-[#FDF4F3] px-4 py-3 text-xs text-[#7F2318]"
        >
          {error}
        </div>
      )}

      {/* Profile Card */}
      <section className="bg-white border border-[#DFDAD0] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DC] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#143D2B]">Profile</h2>
            <p className="text-xs text-[#526058] mt-0.5">
              Authenticated server session · Isolated workspace data
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            Signed in
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <dt className="text-[#526058]">Name</dt>
            <dd className="mt-1 font-semibold text-[#17231D] text-sm">{user.name}</dd>
          </div>
          <div>
            <dt className="text-[#526058]">Email</dt>
            <dd className="mt-1 font-semibold text-[#17231D] text-sm break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="text-[#526058]">Member since</dt>
            <dd className="mt-1 font-mono text-[#17231D] tabular-nums">
              {new Date(user.createdAt).toLocaleDateString()}
            </dd>
          </div>
        </dl>
      </section>

      {/* Plan & Usage Card */}
      <section className="bg-white border border-[#DFDAD0] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DC] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#143D2B]">
              Plan & Monthly Usage ({usage.billingMonth})
            </h2>
            <p className="text-xs text-[#526058] mt-0.5">
              Only live Gemini analyses count toward your monthly quota. Demo Mode never uses quota.
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold text-[#143D2B]">
              {proActive ? 'Pro Plan' : 'Free Plan'}
            </div>
            <div className="text-xs text-[#526058]">
              Status: <span className="font-mono">{user.subscriptionStatus}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[#17231D]">Live Gemini analyses this month</span>
            <span className="font-mono font-semibold text-[#143D2B] tabular-nums">
              {usage.isUnlimited
                ? `${usage.used} used · Unlimited`
                : `${usage.used} / ${usage.limit} used (${usage.remaining} remaining)`}
            </span>
          </div>

          {!usage.isUnlimited && (
            <div className="w-full h-2 rounded-full bg-[#EFEAE0] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  usagePercent >= 100 ? 'bg-[#B91C1C]' : 'bg-[#143D2B]'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          )}

          {user.currentPeriodEnd && (
            <p className="text-xs text-[#526058]">
              Current billing period ends{' '}
              <span className="font-mono tabular-nums">
                {new Date(user.currentPeriodEnd).toLocaleDateString()}
              </span>
            </p>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          {!proActive ? (
            <button
              type="button"
              onClick={handleCheckout}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {busyAction === 'checkout' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="w-4 h-4" aria-hidden="true" />
              )}
              Upgrade to Pro ($19/mo)
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePortal}
              disabled={busyAction !== null || !user.hasStripeCustomer}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-[#143D2B] bg-[#EEF5F2] hover:bg-[#DFECE6] border border-[#B7D5C9] rounded-md transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {busyAction === 'portal' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="w-4 h-4" aria-hidden="true" />
              )}
              Manage Stripe Billing
            </button>
          )}

          <button
            type="button"
            onClick={onNavigatePricing}
            className="px-4 py-2.5 min-h-[40px] text-xs font-medium text-[#3A4740] bg-white hover:bg-[#F5F1E8] border border-[#D4CEC1] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Compare plans
          </button>

          {!stripeConfigured && !proActive && (
            <span className="text-xs text-[#526058]">
              Stripe test credentials required in <code className="font-mono">.env.local</code> for checkout.
            </span>
          )}
        </div>
      </section>

      {/* Sign out */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSignOutClick}
          disabled={busyAction !== null}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#7F2318] bg-[#FDF4F3] hover:bg-[#FAE6E3] border border-[#E6B8B3] rounded-md transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}
