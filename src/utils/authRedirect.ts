export function getAuthErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' ? code : '';
}

export function isPopupBlockedError(err: unknown): boolean {
  return getAuthErrorCode(err) === 'auth/popup-blocked';
}

export async function runGooglePopupWithRedirectFallback<T>(
  signInPopup: () => Promise<T>,
  signInRedirect: () => Promise<unknown>
): Promise<{ method: 'popup' | 'redirect'; result?: T }> {
  try {
    const result = await signInPopup();
    return { method: 'popup', result };
  } catch (err) {
    if (isPopupBlockedError(err)) {
      await signInRedirect();
      return { method: 'redirect' };
    }
    throw err;
  }
}
