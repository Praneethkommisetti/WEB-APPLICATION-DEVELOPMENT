import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuthErrorCode,
  isPopupBlockedError,
  runGooglePopupWithRedirectFallback,
} from './authRedirect';

test('isPopupBlockedError matches only auth/popup-blocked', () => {
  assert.equal(isPopupBlockedError({ code: 'auth/popup-blocked' }), true);
  assert.equal(isPopupBlockedError({ code: 'auth/popup-closed-by-user' }), false);
  assert.equal(isPopupBlockedError({ code: 'auth/cancelled-popup-request' }), false);
  assert.equal(isPopupBlockedError(new Error('network error')), false);
  assert.equal(getAuthErrorCode(null), '');
});

test('runGooglePopupWithRedirectFallback completes with popup when allowed', async () => {
  let redirectCalled = false;
  const out = await runGooglePopupWithRedirectFallback(
    async () => ({ user: 'ok' }),
    async () => {
      redirectCalled = true;
    }
  );
  assert.equal(out.method, 'popup');
  assert.deepEqual(out.result, { user: 'ok' });
  assert.equal(redirectCalled, false);
});

test('runGooglePopupWithRedirectFallback falls back to redirect on auth/popup-blocked', async () => {
  let redirectCalled = false;
  const out = await runGooglePopupWithRedirectFallback(
    async () => {
      const err = new Error('Popup blocked') as Error & { code: string };
      err.code = 'auth/popup-blocked';
      throw err;
    },
    async () => {
      redirectCalled = true;
    }
  );
  assert.equal(out.method, 'redirect');
  assert.equal(redirectCalled, true);
});

test('runGooglePopupWithRedirectFallback rethrows non-popup-blocked errors without redirect', async () => {
  let redirectCalled = false;
  await assert.rejects(
    () =>
      runGooglePopupWithRedirectFallback(
        async () => {
          const err = new Error('Closed by user') as Error & { code: string };
          err.code = 'auth/popup-closed-by-user';
          throw err;
        },
        async () => {
          redirectCalled = true;
        }
      ),
    /Closed by user/
  );
  assert.equal(redirectCalled, false);
});
