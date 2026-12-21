import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractFirebaseAuthCode, formatGoogleSignInError } from './authError.ts';

describe('Firebase Google Sign-In error formatting', () => {
  it('extracts Firebase auth codes from structured errors and Error messages', () => {
    assert.equal(extractFirebaseAuthCode({ code: 'auth/popup-blocked' }), 'auth/popup-blocked');
    assert.equal(
      extractFirebaseAuthCode(new Error('Firebase: Error (auth/unauthorized-domain).')),
      'auth/unauthorized-domain'
    );
    assert.equal(extractFirebaseAuthCode(new Error('Unknown failure')), null);
  });

  it('silently ignores user-closed or cancelled popup requests', () => {
    assert.equal(formatGoogleSignInError({ code: 'auth/popup-closed-by-user' }), null);
    assert.equal(formatGoogleSignInError({ code: 'auth/cancelled-popup-request' }), null);
  });

  it('surfaces the exact hostname for auth/unauthorized-domain', () => {
    const msg = formatGoogleSignInError(
      { code: 'auth/unauthorized-domain' },
      'my-docs.vercel.app'
    );
    assert.ok(msg);
    assert.match(msg, /my-docs\.vercel\.app/);
    assert.match(msg, /Authorized domains/);
  });

  it('gives clear popup, network, provider, and fallback code diagnostics', () => {
    const popupMsg = formatGoogleSignInError({ code: 'auth/popup-blocked' });
    assert.ok(popupMsg && /popup/i.test(popupMsg));

    const netMsg = formatGoogleSignInError({ code: 'auth/network-request-failed' });
    assert.ok(netMsg && /firebaseapp\.com/i.test(netMsg));

    const opMsg = formatGoogleSignInError({ code: 'auth/operation-not-allowed' });
    assert.ok(opMsg && /Sign-in method/i.test(opMsg));

    const otherMsg = formatGoogleSignInError({ code: 'auth/internal-error' });
    assert.ok(otherMsg && otherMsg.includes('auth/internal-error'));
  });
});
