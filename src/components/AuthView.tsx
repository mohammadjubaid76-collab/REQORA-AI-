import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, Lock, Play } from 'lucide-react';
import type { PublicUser, UsageSummary } from '../types/reqora';
import { apiFetch, setInMemoryAuthToken } from '../utils/apiClient';

interface AuthViewProps {
  initialMode: 'signin' | 'signup';
  notice?: string | null;
  onSuccess: (user: PublicUser, usage: UsageSummary) => void;
  onSwitchMode: (mode: 'signin' | 'signup') => void;
  onNavigatePricing: () => void;
  onOpenDemoSandbox: () => void;
}

export function AuthView({
  initialMode,
  notice,
  onSuccess,
  onSwitchMode,
  onNavigatePricing,
  onOpenDemoSandbox,
}: AuthViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignUp = initialMode === 'signup';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isSignUp && trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (isSignUp && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!isSignUp && !password) {
      setError('Please enter your password.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const endpoint = isSignUp ? '/api/auth/signup' : '/api/auth/signin';
      const payload = isSignUp
        ? { name: trimmedName, email: trimmedEmail, password }
        : { email: trimmedEmail, password };

      const response = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => null)) as {
        user?: PublicUser;
        usage?: UsageSummary;
        token?: string;
        error?: string;
      } | null;

      if (!response.ok || !body?.user || !body?.usage) {
        setError(
          body?.error ??
            (isSignUp
              ? 'Unable to create your account. Please check your details.'
              : 'Unable to sign in. Please verify your email and password.')
        );
        return;
      }

      if (body.token) {
        setInMemoryAuthToken(body.token);
      }
      onSuccess(body.user, body.usage);
    } catch {
      setError('Unable to reach the authentication server. Verify the server is running.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6 py-4">
      {notice && (
        <div
          role="status"
          className="rounded-lg border border-[#E5C98B] bg-[#FEF7E6] px-4 py-3 flex items-start gap-2.5 text-xs text-[#78350F]"
        >
          <Lock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <section
        aria-labelledby="auth-heading"
        className="bg-white border border-[#DFDAD0] rounded-lg overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#EAE5DC] bg-[#FCFBF7] space-y-3">
          <div className="inline-flex p-1 bg-[#F3EFE4] border border-[#DFDAD0] rounded-md gap-1">
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('signin');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isSignUp
                  ? 'bg-white text-[#143D2B] border border-[#DFDAD0]'
                  : 'text-[#526058] hover:text-[#143D2B]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('signup');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSignUp
                  ? 'bg-white text-[#143D2B] border border-[#DFDAD0]'
                  : 'text-[#526058] hover:text-[#143D2B]'
              }`}
            >
              Create account
            </button>
          </div>

          <div>
            <h1 id="auth-heading" className="text-xl font-semibold text-[#143D2B]">
              {isSignUp ? 'Create your Reqora AI account' : 'Sign in to Reqora AI'}
            </h1>
            <p className="text-xs text-[#526058] mt-1 leading-relaxed">
              {isSignUp
                ? 'Start with the Free plan (3 live Gemini analyses/month) and keep your project briefs saved privately.'
                : 'Access your saved client briefs, deliverables checklists, and billing plan.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {isSignUp && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[#17231D]">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting}
                placeholder="Alex Morgan"
                className="w-full rounded-md border border-[#D4CEC1] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#17231D] placeholder:text-[#86918B] focus:border-[#143D2B] focus:outline-none focus:ring-2 focus:ring-[#143D2B]/15"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#17231D]">
              Work email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              placeholder="alex@studio.com"
              className="w-full rounded-md border border-[#D4CEC1] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#17231D] placeholder:text-[#86918B] focus:border-[#143D2B] focus:outline-none focus:ring-2 focus:ring-[#143D2B]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-semibold text-[#17231D]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              placeholder={isSignUp ? 'At least 8 characters' : 'Enter your password'}
              className="w-full rounded-md border border-[#D4CEC1] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#17231D] placeholder:text-[#86918B] focus:border-[#143D2B] focus:outline-none focus:ring-2 focus:ring-[#143D2B]/15"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-[#E6B8B3] bg-[#FDF4F3] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#7F2318]"
            >
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#143D2B] hover:bg-[#0E2C1F] rounded-md transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                {isSignUp ? 'Creating account...' : 'Signing in...'}
              </>
            ) : (
              <>
                {isSignUp ? 'Create free account' : 'Sign in'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <div className="px-6 py-4 border-t border-[#EAE5DC] bg-[#FCFBF7] flex flex-wrap items-center justify-between gap-3 text-xs text-[#526058]">
          <button
            type="button"
            onClick={onNavigatePricing}
            className="font-medium text-[#143D2B] hover:underline cursor-pointer"
          >
            Compare Free & Pro plans
          </button>

          <button
            type="button"
            onClick={onOpenDemoSandbox}
            className="inline-flex items-center gap-1.5 font-medium text-[#78350F] hover:text-[#143D2B] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            Try Demo Mode (Not Saved)
          </button>
        </div>
      </section>
    </div>
  );
}
