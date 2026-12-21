import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveGoogleRedirectResult,
  shouldFallbackToRedirect,
  signInWithGooglePopupOrRedirect,
} from './authRedirect';

test('shouldFallbackToRedirect matches popup-blocked and cancelled-popup-request only', () => {
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-blocked' }), true);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/cancelled-popup-request' }), true);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-closed-by-user' }), false);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/network-request-failed' }), false);
  assert.equal(shouldFallbackToRedirect(new Error('plain error')), false);
  assert.equal(shouldFallbackToRedirect(null), false);
});

test('signInWithGooglePopupOrRedirect succeeds via popup without calling redirect', async () => {
  let redirectCalls = 0;
  const mockCred = { user: { uid: 'u1' } };

  const result = await signInWithGooglePopupOrRedirect({
    auth: { id: 'auth' },
    provider: { id: 'google' },
    signInWithPopup: async () => mockCred,
    signInWithRedirect: async () => {
      redirectCalls += 1;
    },
  });

  assert.deepEqual(result, { status: 'popup', credential: mockCred });
  assert.equal(redirectCalls, 0);
});

test('signInWithGooglePopupOrRedirect falls back to signInWithRedirect on auth/popup-blocked', async () => {
  const redirectArgs: Array<{ auth: unknown; provider: unknown }> = [];
  const authObj = { id: 'auth-instance' };
  const providerObj = { id: 'google-provider' };

  const result = await signInWithGooglePopupOrRedirect({
    auth: authObj,
    provider: providerObj,
    signInWithPopup: async () => {
      throw Object.assign(new Error('Popup blocked'), { code: 'auth/popup-blocked' });
    },
    signInWithRedirect: async (auth, provider) => {
      redirectArgs.push({ auth, provider });
    },
  });

  assert.deepEqual(result, { status: 'redirect' });
  assert.equal(redirectArgs.length, 1);
  assert.equal(redirectArgs[0].auth, authObj);
  assert.equal(redirectArgs[0].provider, providerObj);
});

test('signInWithGooglePopupOrRedirect falls back to signInWithRedirect on auth/cancelled-popup-request', async () => {
  let redirectCalled = false;

  const result = await signInWithGooglePopupOrRedirect({
    auth: {},
    provider: {},
    signInWithPopup: async () => {
      throw Object.assign(new Error('Cancelled popup request'), {
        code: 'auth/cancelled-popup-request',
      });
    },
    signInWithRedirect: async () => {
      redirectCalled = true;
    },
  });

  assert.deepEqual(result, { status: 'redirect' });
  assert.equal(redirectCalled, true);
});

test('signInWithGooglePopupOrRedirect rethrows non-fallback errors without calling redirect', async () => {
  let redirectCalled = false;

  await assert.rejects(
    () =>
      signInWithGooglePopupOrRedirect({
        auth: {},
        provider: {},
        signInWithPopup: async () => {
          throw Object.assign(new Error('Closed by user'), { code: 'auth/popup-closed-by-user' });
        },
        signInWithRedirect: async () => {
          redirectCalled = true;
        },
      }),
    (err: unknown) => (err as { code?: string })?.code === 'auth/popup-closed-by-user'
  );

  assert.equal(redirectCalled, false);
});

test('signInWithGooglePopupOrRedirect propagates redirect initiation errors', async () => {
  await assert.rejects(
    () =>
      signInWithGooglePopupOrRedirect({
        auth: {},
        provider: {},
        signInWithPopup: async () => {
          throw Object.assign(new Error('Popup blocked'), { code: 'auth/popup-blocked' });
        },
        signInWithRedirect: async () => {
          throw Object.assign(new Error('Unauthorized domain'), {
            code: 'auth/unauthorized-domain',
          });
        },
      }),
    (err: unknown) => (err as { code?: string })?.code === 'auth/unauthorized-domain'
  );
});

test('resolveGoogleRedirectResult handles user credential, null result, and error', async () => {
  const signedIn = await resolveGoogleRedirectResult({
    auth: {},
    getRedirectResult: async () => ({ user: { uid: 'redirect-user' } }),
  });
  assert.deepEqual(signedIn, {
    status: 'signed-in',
    credential: { user: { uid: 'redirect-user' } },
  });

  const none = await resolveGoogleRedirectResult({
    auth: {},
    getRedirectResult: async () => null,
  });
  assert.deepEqual(none, { status: 'none' });

  const errored = await resolveGoogleRedirectResult({
    auth: {},
    getRedirectResult: async () => {
      throw Object.assign(new Error('Redirect cancelled'), {
        code: 'auth/redirect-cancelled-by-user',
      });
    },
  });
  assert.equal(errored.status, 'error');
  assert.equal((errored as { error: { code?: string } }).error.code, 'auth/redirect-cancelled-by-user');
});
