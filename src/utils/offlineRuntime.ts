export interface OfflineUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
}

export const OFFLINE_LOCAL_UID = 'local_offline';

export const OFFLINE_LOCAL_USER: OfflineUserSummary = {
  uid: OFFLINE_LOCAL_UID,
  displayName: 'Modalità Offline Locale',
  email: null,
};

/**
 * Returns true when the app is opened directly from disk (double-clicking the standalone .html file)
 * without a local HTTP/Node.js server.
 */
export function isFileProtocol(protocol?: string): boolean {
  if (typeof protocol === 'string') {
    return protocol.toLowerCase() === 'file:';
  }
  if (typeof window === 'undefined' || !window.location) {
    return false;
  }
  return window.location.protocol.toLowerCase() === 'file:';
}

/**
 * Updates the URL hash safely across both HTTP/HTTPS servers and file:// standalone HTML
 * (where history.pushState can throw SecurityError in strict browser environments).
 */
export function safePushHash(targetHash: string): void {
  if (typeof window === 'undefined') return;
  const normalized = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
  if (window.location.hash === normalized) return;

  if (isFileProtocol()) {
    window.location.hash = normalized;
    return;
  }

  try {
    window.history.pushState(null, '', normalized);
  } catch {
    window.location.hash = normalized;
  }
}
