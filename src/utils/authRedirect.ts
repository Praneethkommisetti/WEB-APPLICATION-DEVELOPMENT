export const POPUP_REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/cancelled-popup-request',
]);

export function shouldFallbackToRedirect(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  return typeof code === 'string' && POPUP_REDIRECT_FALLBACK_CODES.has(code);
}

export type GoogleSignInOutcome<TCred> =
  | { status: 'popup'; credential: TCred }
  | { status: 'redirect' };

export async function signInWithGooglePopupOrRedirect<TAuth, TProvider, TCred>({
  auth,
  provider,
  signInWithPopup,
  signInWithRedirect,
}: {
  auth: TAuth;
  provider: TProvider;
  signInWithPopup: (auth: TAuth, provider: TProvider) => Promise<TCred>;
  signInWithRedirect: (auth: TAuth, provider: TProvider) => Promise<unknown>;
}): Promise<GoogleSignInOutcome<TCred>> {
  try {
    const credential = await signInWithPopup(auth, provider);
    return { status: 'popup', credential };
  } catch (err) {
    if (shouldFallbackToRedirect(err)) {
      await signInWithRedirect(auth, provider);
      return { status: 'redirect' };
    }
    throw err;
  }
}

export type RedirectResolution<TCred> =
  | { status: 'signed-in'; credential: TCred }
  | { status: 'none' }
  | { status: 'error'; error: unknown };

export async function resolveGoogleRedirectResult<TAuth, TCred extends { user?: unknown }>({
  auth,
  getRedirectResult,
}: {
  auth: TAuth;
  getRedirectResult: (auth: TAuth) => Promise<TCred | null>;
}): Promise<RedirectResolution<TCred>> {
  try {
    const credential = await getRedirectResult(auth);
    if (credential && credential.user) {
      return { status: 'signed-in', credential };
    }
    return { status: 'none' };
  } catch (error) {
    return { status: 'error', error };
  }
}
