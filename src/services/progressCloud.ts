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
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import {
  ProgressionState,
  normalizeProgression,
} from '../utils/progressionUnlock';
import {
  AccountPerksState,
  normalizeAccountPerks,
} from '../utils/accountPerks';

const COLLECTION_NAME = 'userProgress';
const UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export type CloudSyncablePerks = Pick<
  AccountPerksState,
  'bookmarkedApis' | 'quizBestScore' | 'quizSessionsCompleted'
>;

export interface CloudProgressLoadResult {
  exists: boolean;
  state: ProgressionState | null;
  perks: CloudSyncablePerks | null;
}

function assertValidUid(uid: string): void {
  if (!UID_REGEX.test(uid)) {
    throw new Error('Invalid user identifier for cloud progress sync.');
  }
}

export function subscribeAuthState(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFromGoogle(): Promise<void> {
  await signOut(auth);
}

/**
 * Fetches the authenticated user's single progress document via one-time getDoc.
 * Never lists or scans collections.
 */
export async function loadCloudProgress(
  uid: string
): Promise<CloudProgressLoadResult> {
  assertValidUid(uid);
  const path = `${COLLECTION_NAME}/${uid}`;
  try {
    const ref = doc(db, COLLECTION_NAME, uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { exists: false, state: null, perks: null };
    }
    const raw = snap.data();
    const cleanPerks = normalizeAccountPerks({
      bookmarkedApis: raw.bookmarkedApis,
      quizBestScore: raw.quizBestScore,
      quizSessionsCompleted: raw.quizSessionsCompleted,
    });
    return {
      exists: true,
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
    handleFirestoreError(error, OperationType.GET, path);
  }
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

  if (!docAlreadyExists) {
    try {
      await setDoc(ref, {
        uid,
        completedLessons: clean.completedLessons,
        completedGames: clean.completedGames,
        unlockAll: clean.unlockAll,
        ...perksFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  try {
    await updateDoc(ref, {
      completedLessons: clean.completedLessons,
      completedGames: clean.completedGames,
      unlockAll: clean.unlockAll,
      ...perksFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('No document to update') || message.includes('not-found')) {
      try {
        await setDoc(ref, {
          uid,
          completedLessons: clean.completedLessons,
          completedGames: clean.completedGames,
          unlockAll: clean.unlockAll,
          ...perksFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
