let inMemoryAuthToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function clearInMemoryAuthToken() {
  inMemoryAuthToken = null;
}

export async function apiFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'ReqoraClient');

  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  return fetch(input, {
    ...init,
    credentials: 'same-origin',
    headers,
  });
}

export function isAllowedStripeRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'checkout.stripe.com' ||
      parsed.hostname === 'billing.stripe.com' ||
      parsed.hostname.endsWith('.stripe.com')
    );
  } catch {
    return false;
  }
}
