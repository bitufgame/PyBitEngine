# PyBitEngine Academy — Firestore Security Specification

## 1. Data Invariants

1. **Single-Owner Private Progress**: Each document at `/userProgress/{userId}` belongs strictly to the verified authenticated user whose `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's progress document.
2. **Zero PII Storage**: `/userProgress/{userId}` stores only `uid`, `completedLessons`, `completedGames`, `unlockAll`, optional `bookmarkedApis`, optional `quizBestScore`, optional `quizSessionsCompleted`, `createdAt`, and `updatedAt`. Email addresses, display names, phone numbers, and photos are never persisted to Firestore.
3. **No Collection Enumeration**: `allow list: if false;` on `/userProgress/{userId}` and default-deny catch-all `match /{document=**} { allow read, write: if false; }` prevent any collection scraping or access to unknown paths.
4. **Strict Key & Volumetric Bounds**:
   - Document ID `{userId}` must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
   - Only the 6 required keys plus 3 optional keys (`bookmarkedApis`, `quizBestScore`, `quizSessionsCompleted`) are accepted — shadow/ghost fields (e.g., `role`, `isAdmin`, `email`) are always rejected.
   - `completedLessons` is a list of at most 21 integers, strictly restricted to `[0..20]`.
   - `completedGames` is a list of at most 3 strings, strictly restricted to `['game-easy-stars', 'game-medium-labyrinth', 'game-hard-shadows']`.
   - `unlockAll` is strictly a boolean.
   - `bookmarkedApis` (when present) is a list of at most 50 valid API identifiers matching `^[A-Za-z_][A-Za-z0-9_]{0,80}$`.
   - `quizBestScore` (when present) is an integer in `0..100`.
   - `quizSessionsCompleted` (when present) is an integer in `0..10000`.
5. **Temporal & Identity Immutability**:
   - `createdAt` must equal `request.time` on `create` and remain strictly equal to `resource.data.createdAt` on `update`.
   - `updatedAt` must equal `request.time` on both `create` and `update`.
   - `uid` must equal `request.auth.uid` and `userId` on `create`, and remain immutable on `update`.
6. **Verified Identity Mandate**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Read (`get`)**: Anonymous client tries to read `/userProgress/user_alice`.
2. **Unverified Email Write (`create`)**: Authenticated user with `email_verified: false` tries to create `/userProgress/user_alice`.
3. **Cross-User Read (`get`)**: Verified `user_bob` tries to read `/userProgress/user_alice`.
4. **Collection Enumeration (`list`)**: Verified `user_alice` tries to `list` `/userProgress`.
5. **Identity Spoofing on Create (`create`)**: Verified `user_alice` writes `/userProgress/user_alice` with `uid: "user_bob"`.
6. **Shadow Field Injection (`create`)**: Verified `user_alice` includes an undeclared ghost field `isAdmin: true` or `role: "admin"`.
7. **ID Poisoning (`create`)**: Verified `user_alice` targets an invalid/oversized path ID containing spaces or > 128 chars.
8. **Array Overflow / Invalid Lesson ID (`create`)**: `completedLessons` contains `99` or string `"0"` or > 21 items.
9. **Invalid Game Enum Injection (`update`)**: `completedGames` contains `"arbitrary-untrusted-string"`.
10. **Value Poisoning on Whitelisted Key (`update`)**: `unlockAll` set to `"true"` (string) or a 1MB string instead of boolean.
11. **Immutable Field Tampering (`update`)**: Verified `user_alice` attempts to modify `createdAt` or `uid` during an update.
12. **Client Timestamp Forgery (`create` / `update`)**: `updatedAt` set to a forged past/future timestamp instead of `request.time`.
13. **Bookmark Overflow / Injection (`update`)**: `bookmarkedApis` has > 50 entries or non-identifier strings.
14. **Quiz Stat Out-of-Range (`update`)**: `quizBestScore` > 100 or `quizSessionsCompleted` > 10000.
