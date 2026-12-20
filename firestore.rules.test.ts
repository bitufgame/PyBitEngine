import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Pure policy evaluator mirroring firestore.rules for /userProgress/{userId},
 * plus static assertions that firestore.rules implements all Eight Pillars.
 * Verifies all 12 "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * and valid owner operations return ALLOW.
 */

interface AuthContext {
  uid: string;
  token: {
    email_verified?: boolean;
    email?: string;
  };
}

interface RuleContext {
  auth: AuthContext | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  collection: string;
  docId: string;
  requestTime: number;
  incoming?: Record<string, unknown>;
  existing?: Record<string, unknown>;
}

const VALID_LESSONS = new Set(Array.from({ length: 21 }, (_, i) => i));
const VALID_GAMES = new Set([
  'game-easy-stars',
  'game-medium-labyrinth',
  'game-hard-shadows',
]);
const REQUIRED_KEYS = new Set([
  'uid',
  'completedLessons',
  'completedGames',
  'unlockAll',
  'createdAt',
  'updatedAt',
]);
const ALLOWED_KEYS = new Set([
  'uid',
  'completedLessons',
  'completedGames',
  'unlockAll',
  'bookmarkedApis',
  'quizBestScore',
  'quizSessionsCompleted',
  'createdAt',
  'updatedAt',
]);
const UPDATABLE_KEYS = new Set([
  'completedLessons',
  'completedGames',
  'unlockAll',
  'bookmarkedApis',
  'quizBestScore',
  'quizSessionsCompleted',
  'updatedAt',
]);

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidUserProgress(data: Record<string, unknown>, userId: string, authUid: string): boolean {
  const keys = Object.keys(data);
  for (const req of REQUIRED_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data, req)) return false;
  }
  for (const k of keys) {
    if (!ALLOWED_KEYS.has(k)) return false;
  }
  if (!isValidId(data.uid) || data.uid !== authUid || data.uid !== userId) return false;
  if (!Array.isArray(data.completedLessons) || data.completedLessons.length > 21) return false;
  if (
    data.completedLessons.length > 0 &&
    (typeof data.completedLessons[0] !== 'number' || !Number.isInteger(data.completedLessons[0]))
  ) {
    return false;
  }
  for (const item of data.completedLessons) {
    if (typeof item !== 'number' || !Number.isInteger(item) || !VALID_LESSONS.has(item)) {
      return false;
    }
  }
  if (!Array.isArray(data.completedGames) || data.completedGames.length > 3) return false;
  if (data.completedGames.length > 0 && typeof data.completedGames[0] !== 'string') {
    return false;
  }
  for (const item of data.completedGames) {
    if (typeof item !== 'string' || !VALID_GAMES.has(item)) return false;
  }
  if (typeof data.unlockAll !== 'boolean') return false;
  if (Object.prototype.hasOwnProperty.call(data, 'bookmarkedApis')) {
    if (!Array.isArray(data.bookmarkedApis) || data.bookmarkedApis.length > 50) return false;
    if (data.bookmarkedApis.length > 0) {
      const first = data.bookmarkedApis[0];
      if (
        typeof first !== 'string' ||
        first.length < 1 ||
        first.length > 81 ||
        !/^[A-Za-z_][A-Za-z0-9_]{0,80}$/.test(first)
      ) {
        return false;
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(data, 'quizBestScore')) {
    if (
      typeof data.quizBestScore !== 'number' ||
      !Number.isInteger(data.quizBestScore) ||
      data.quizBestScore < 0 ||
      data.quizBestScore > 100
    ) {
      return false;
    }
  }
  if (Object.prototype.hasOwnProperty.call(data, 'quizSessionsCompleted')) {
    if (
      typeof data.quizSessionsCompleted !== 'number' ||
      !Number.isInteger(data.quizSessionsCompleted) ||
      data.quizSessionsCompleted < 0 ||
      data.quizSessionsCompleted > 10000
    ) {
      return false;
    }
  }
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;
  return true;
}

function evaluateRule(ctx: RuleContext): 'ALLOW' | 'PERMISSION_DENIED' {
  if (ctx.collection !== 'userProgress') return 'PERMISSION_DENIED';
  if (!ctx.auth || ctx.auth.token.email_verified !== true) return 'PERMISSION_DENIED';
  if (ctx.operation === 'list') return 'PERMISSION_DENIED';
  if (!isValidId(ctx.docId)) return 'PERMISSION_DENIED';
  const isOwner = ctx.auth.uid === ctx.docId;

  if (ctx.operation === 'get' || ctx.operation === 'delete') {
    return isOwner ? 'ALLOW' : 'PERMISSION_DENIED';
  }

  if (ctx.operation === 'create') {
    if (!ctx.incoming) return 'PERMISSION_DENIED';
    const valid = isValidUserProgress(ctx.incoming, ctx.docId, ctx.auth.uid);
    const timeOk =
      ctx.incoming.createdAt === ctx.requestTime &&
      ctx.incoming.updatedAt === ctx.requestTime;
    return valid && timeOk ? 'ALLOW' : 'PERMISSION_DENIED';
  }

  if (ctx.operation === 'update') {
    if (!ctx.incoming || !ctx.existing || !isOwner) return 'PERMISSION_DENIED';
    if (!isValidUserProgress(ctx.incoming, ctx.docId, ctx.auth.uid)) return 'PERMISSION_DENIED';
    if (ctx.incoming.uid !== ctx.existing.uid) return 'PERMISSION_DENIED';
    if (ctx.incoming.createdAt !== ctx.existing.createdAt) return 'PERMISSION_DENIED';
    if (ctx.incoming.updatedAt !== ctx.requestTime) return 'PERMISSION_DENIED';
    const allKeys = new Set([...Object.keys(ctx.incoming), ...Object.keys(ctx.existing)]);
    for (const k of allKeys) {
      if (JSON.stringify(ctx.incoming[k]) !== JSON.stringify(ctx.existing[k])) {
        if (!UPDATABLE_KEYS.has(k)) return 'PERMISSION_DENIED';
      }
    }
    return 'ALLOW';
  }

  return 'PERMISSION_DENIED';
}

const ALICE: AuthContext = {
  uid: 'user_alice_01',
  token: { email_verified: true, email: 'alice@example.com' },
};
const BOB: AuthContext = {
  uid: 'user_bob_02',
  token: { email_verified: true, email: 'bob@example.com' },
};
const UNVERIFIED_ALICE: AuthContext = {
  uid: 'user_alice_01',
  token: { email_verified: false, email: 'alice@example.com' },
};

const NOW = 1_760_000_000;
const BASE_DOC = {
  uid: ALICE.uid,
  completedLessons: [0, 1],
  completedGames: [],
  unlockAll: false,
  createdAt: NOW - 100,
  updatedAt: NOW - 100,
};

describe('Firestore Security Rules — Dirty Dozen Adversarial Payloads', () => {
  it('1. Denies unauthenticated read', () => {
    assert.equal(
      evaluateRule({ auth: null, operation: 'get', collection: 'userProgress', docId: ALICE.uid, requestTime: NOW }),
      'PERMISSION_DENIED'
    );
  });

  it('2. Denies unverified email user create', () => {
    assert.equal(
      evaluateRule({
        auth: UNVERIFIED_ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        incoming: { ...BASE_DOC, createdAt: NOW, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('3. Denies cross-user read', () => {
    assert.equal(
      evaluateRule({ auth: BOB, operation: 'get', collection: 'userProgress', docId: ALICE.uid, requestTime: NOW }),
      'PERMISSION_DENIED'
    );
  });

  it('4. Denies collection enumeration (list)', () => {
    assert.equal(
      evaluateRule({ auth: ALICE, operation: 'list', collection: 'userProgress', docId: '', requestTime: NOW }),
      'PERMISSION_DENIED'
    );
  });

  it('5. Denies identity spoofing on create (uid mismatch)', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        incoming: { ...BASE_DOC, uid: BOB.uid, createdAt: NOW, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('6. Denies shadow field injection (isAdmin / role)', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        incoming: { ...BASE_DOC, createdAt: NOW, updatedAt: NOW, isAdmin: true },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('7. Denies ID poisoning (oversized or invalid characters)', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: 'bad id with spaces',
        requestTime: NOW,
        incoming: { ...BASE_DOC, uid: 'bad id with spaces', createdAt: NOW, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('8. Denies invalid lesson index or array overflow', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        incoming: { ...BASE_DOC, completedLessons: [0, 99], createdAt: NOW, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('9. Denies invalid game project enum injection on update', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, completedGames: ['evil-injected-game'], updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('10. Denies value poisoning on whitelisted key (unlockAll as string)', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, unlockAll: 'yes', updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('11. Denies immutable createdAt tampering on update', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, createdAt: NOW, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('12. Denies forged client timestamp on update', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, unlockAll: true, updatedAt: NOW - 50 },
      }),
      'PERMISSION_DENIED'
    );
  });
  it('13. Denies oversized bookmarkedApis (> 50) or malformed API identifier', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: {
          ...BASE_DOC,
          bookmarkedApis: Array.from({ length: 51 }, (_, i) => `FDx12Api_${i}`),
          updatedAt: NOW,
        },
      }),
      'PERMISSION_DENIED'
    );
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: {
          ...BASE_DOC,
          bookmarkedApis: ['invalid api with spaces!'],
          updatedAt: NOW,
        },
      }),
      'PERMISSION_DENIED'
    );
  });

  it('14. Denies out-of-range quizBestScore (> 100 or negative) and quizSessionsCompleted (> 10000)', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, quizBestScore: 150, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: { ...BASE_DOC, quizSessionsCompleted: 10001, updatedAt: NOW },
      }),
      'PERMISSION_DENIED'
    );
  });
});

describe('Firestore Security Rules — Valid Owner Flows & Static Structure', () => {
  it('Allows valid verified owner create, update (with optional perks), get, and delete', () => {
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'create',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        incoming: { ...BASE_DOC, createdAt: NOW, updatedAt: NOW },
      }),
      'ALLOW'
    );
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'update',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
        existing: BASE_DOC,
        incoming: {
          ...BASE_DOC,
          completedLessons: [0, 1, 2],
          completedGames: ['game-easy-stars'],
          unlockAll: true,
          bookmarkedApis: ['FDx12Init', 'FDx12SpriteDraw'],
          quizBestScore: 90,
          quizSessionsCompleted: 4,
          updatedAt: NOW,
        },
      }),
      'ALLOW'
    );
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'get',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
      }),
      'ALLOW'
    );
    assert.equal(
      evaluateRule({
        auth: ALICE,
        operation: 'delete',
        collection: 'userProgress',
        docId: ALICE.uid,
        requestTime: NOW,
      }),
      'ALLOW'
    );
  });

  it('firestore.rules contains required hardened directives', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
    const targetPath = fs.existsSync(draftPath) ? draftPath : rulesPath;
    const content = fs.readFileSync(targetPath, 'utf8');
    assert.match(content, /rules_version\s*=\s*'2';/);
    assert.match(content, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
    assert.match(content, /request\.auth\.token\.email_verified == true/);
    assert.match(content, /function isValidId\(id\)/);
    assert.match(content, /function isValidUserProgress\(data, userId\)/);
    assert.match(content, /allow list: if false;/);
    assert.match(content, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(content, /data\.bookmarkedApis\.size\(\) <= 50/);
    assert.match(content, /data\.quizBestScore <= 100/);
    assert.match(content, /data\.quizSessionsCompleted <= 10000/);
  });
});
