import type { PublicUser } from '../types/reqora';

export function isUserProActive(
  user: Pick<PublicUser, 'plan' | 'subscriptionStatus'>
): boolean {
  return (
    user.plan === 'pro' &&
    (user.subscriptionStatus === 'active' || user.subscriptionStatus === 'trialing')
  );
}
