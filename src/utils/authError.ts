export function extractFirebaseAuthCode(err: unknown): string | null {
  if (err && typeof err === 'object' && 'code' in err) {
    const rawCode = (err as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim().length > 0) {
      return rawCode.trim();
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\b(auth\/[a-z0-9-]+)\b/i);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Translates Firebase Auth Google sign-in errors into clear, actionable Italian messages.
 * Returns null when the user intentionally closed or superseded the popup.
 */
export function formatGoogleSignInError(
  err: unknown,
  hostname?: string
): string | null {
  const code = extractFirebaseAuthCode(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return null;
  }

  const cleanHost = hostname?.trim();

  if (code === 'auth/unauthorized-domain') {
    return cleanHost
      ? `Dominio non ancora autorizzato in Firebase (${cleanHost}). Aggiungilo in Firebase Console → Authentication → Settings → Authorized domains e riprova.`
      : 'Dominio non ancora autorizzato in Firebase. Aggiungi questo indirizzo in Firebase Console → Authentication → Settings → Authorized domains e riprova.';
  }

  if (code === 'auth/popup-blocked') {
    return 'Il browser ha bloccato il popup di accesso Google. Consenti i popup per questo sito dalla barra degli indirizzi (o apri l’app in una scheda dedicata) e riprova.';
  }

  if (code === 'auth/operation-not-allowed') {
    return 'L’accesso con Google non è abilitato nel progetto Firebase. Attiva il provider Google in Firebase Console → Authentication → Sign-in method.';
  }

  if (code === 'auth/network-request-failed') {
    return 'Errore di rete durante l’accesso Google. Verifica la connessione o disattiva eventuali blocchi/ad-blocker su firebaseapp.com e googleapis.com.';
  }

  if (code === 'auth/web-storage-unsupported' || code === 'auth/missing-initial-state') {
    return 'Il browser ha bloccato i cookie o lo storage necessario per l’accesso Google (spesso in modalità incognito o con protezione anti-tracciamento rigida). Apri il sito in una scheda normale e riprova.';
  }

  if (code) {
    return `Accesso con Google non riuscito (${code}). Riprova aprendo l’app in una scheda dedicata del browser o consentendo popup e cookie per questo sito.`;
  }

  return 'Accesso con Google non riuscito. Riprova consentendo il popup del browser o aprendo il sito in una scheda dedicata.';
}
