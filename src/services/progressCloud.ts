import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
} from '../firebase';
import {
  ProgressionState,
  normalizeProgression,
} from '../utils/progressionUnlock';
import {
  AccountPerksState,
  normalizeAccountPerks,
} from '../utils/accountPerks';
import { isFileProtocol } from '../utils/offlineRuntime';

const COLLECTION_NAME = 'userProgress';
const UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export class CloudOfflineError extends Error {
  constructor(message = 'Client is currently offline.') {
    super(message);
    this.name = 'CloudOfflineError';
  }
}

export type CloudSyncablePerks = Pick<
  AccountPerksState,
  'bookmarkedApis' | 'quizBestScore' | 'quizSessionsCompleted'
>;

export interface CloudProgressLoadResult {
  exists: boolean;
  state: ProgressionState | null;
  perks: CloudSyncablePerks | null;
  offline?: boolean;
}

function assertValidUid(uid: string): void {
  if (!UID_REGEX.test(uid)) {
    throw new Error('Invalid user identifier for cloud progress sync.');
  }
}

function isBrowserOffline(): boolean {
  return (
    isFileProtocol() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function subscribeAuthState(
  callback: (user: User | null) => void
): () => void {
  if (isFileProtocol()) {
    queueMicrotask(() => callback(null));
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  if (isFileProtocol()) {
    throw new Error(
      'In modalità file HTML locale offline l’accesso Google non è necessario: tutte le funzioni della Palestra sono già sbloccate e salvate localmente nel browser.'
    );
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFromGoogle(): Promise<void> {
  if (isFileProtocol()) return;
  await signOut(auth);
}

/**
 * Fetches the authenticated user's single progress document via one-time getDoc.
 * Never lists or scans collections. Retries briefly on transient offline/unavailable
 * transport hiccups before falling back cleanly to local storage.
 */
export async function loadCloudProgress(
  uid: string
): Promise<CloudProgressLoadResult> {
  assertValidUid(uid);
  if (isBrowserOffline()) {
    return { exists: false, state: null, perks: null, offline: true };
  }

  const path = `${COLLECTION_NAME}/${uid}`;
  const ref = doc(db, COLLECTION_NAME, uid);
  const retryDelaysMs = [700, 1500];

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { exists: false, state: null, perks: null, offline: false };
      }
      const raw = snap.data();
      const cleanPerks = normalizeAccountPerks({
        bookmarkedApis: raw.bookmarkedApis,
        quizBestScore: raw.quizBestScore,
        quizSessionsCompleted: raw.quizSessionsCompleted,
      });
      return {
        exists: true,
        offline: false,
        state: normalizeProgression({
          completedLessons: raw.completedLessons,
          completedGames: raw.completedGames,
          unlockAll: raw.unlockAll,
        }),
        perks: {
          bookmarkedApis: cleanPerks.bookmarkedApis,
          quizBestScore: cleanPerks.quizBestScore,
          quizSessionsCompleted: cleanPerks.quizSessionsCompleted,
        },
      };
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (attempt < retryDelaysMs.length && !isBrowserOffline()) {
          await delay(retryDelaysMs[attempt]);
          continue;
        }
        return { exists: false, state: null, perks: null, offline: true };
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  return { exists: false, state: null, perks: null, offline: true };
}

/**
 * Saves sanitized progression & account perks strictly adhering to firebase-blueprint.json:
 * - Creates doc with immutable createdAt: serverTimestamp() if it doesn't exist yet.
 * - Uses targeted updateDoc with updatedAt: serverTimestamp() when updating existing doc.
 */
export async function saveCloudProgress(
  uid: string,
  state: ProgressionState,
  docAlreadyExists: boolean,
  perks?: CloudSyncablePerks
): Promise<void> {
  assertValidUid(uid);
  if (isBrowserOffline()) {
    throw new CloudOfflineError();
  }

  const clean = normalizeProgression(state);
  const cleanPerks = perks ? normalizeAccountPerks(perks) : null;
  const perksFields = cleanPerks
    ? {
        bookmarkedApis: cleanPerks.bookmarkedApis,
        quizBestScore: cleanPerks.quizBestScore,
        quizSessionsCompleted: cleanPerks.quizSessionsCompleted,
      }
    : {};
  const path = `${COLLECTION_NAME}/${uid}`;
  const ref = doc(db, COLLECTION_NAME, uid);

  const writeCreate = async (): Promise<void> => {
    await setDoc(ref, {
      uid,
      completedLessons: clean.completedLessons,
      completedGames: clean.completedGames,
      unlockAll: clean.unlockAll,
      ...perksFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const writeUpdate = async (): Promise<void> => {
    await updateDoc(ref, {
      completedLessons: clean.completedLessons,
      completedGames: clean.completedGames,
      unlockAll: clean.unlockAll,
      ...perksFields,
      updatedAt: serverTimestamp(),
    });
  };

  if (!docAlreadyExists) {
    try {
      await writeCreate();
      return;
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (!isBrowserOffline()) {
          await delay(900);
          try {
            await writeCreate();
            return;
          } catch (retryErr) {
            if (isFirestoreOfflineError(retryErr)) {
              throw new CloudOfflineError();
            }
            handleFirestoreError(retryErr, OperationType.CREATE, path);
          }
        }
        throw new CloudOfflineError();
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  try {
    await writeUpdate();
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      if (!isBrowserOffline()) {
        await delay(900);
        try {
          await writeUpdate();
          return;
        } catch (retryErr) {
          if (isFirestoreOfflineError(retryErr)) {
            throw new CloudOfflineError();
          }
          handleFirestoreError(retryErr, OperationType.UPDATE, path);
        }
      }
      throw new CloudOfflineError();
    }
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('No document to update') || message.includes('not-found')) {
      try {
        await writeCreate();
        return;
      } catch (createErr) {
        if (isFirestoreOfflineError(createErr)) {
          throw new CloudOfflineError();
        }
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
