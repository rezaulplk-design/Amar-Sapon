# Security Specification & Payload-First TDD (`security_spec.md`)

## Phase 1 & Phase 2: Data Invariants & Master Source of Truth

1. **Global Safety Net:** Unmatched document paths default-deny all reads and writes (`allow read, write: if false;`).
2. **Identity & Privilege Isolation:**
   - Verified Firebase Auth (`request.auth != null && request.auth.token.email_verified == true`) is required for every write operation.
   - Admin access is verified solely via `isBootstrappedAdmin()` (bootstrapped admin email `rezaul.plk@gmail.com` with `email_verified == true`) or database membership in `/admins/{uid}` with `email_verified == true`. Client-supplied role fields are ignored/rejected.
3. **PII Isolation (`/users/{userId}`):**
   - Contains student email/name; only the owning UID (`request.auth.uid == userId`) or `isAdmin()` may read (`get`). Blanket `list` for non-admins is denied.
   - Users cannot inject privilege fields (`role`, `isAdmin`, `subscriptionTier`) due to strict `keys().hasAll(...) && keys().hasOnly(...)` validation.
4. **Cache-First Lesson Storage (`/lessons_cache/{lessonKey}`):**
   - Document IDs must match `^[a-zA-Z0-9_\-]+$` and `size() <= 128`, matching `incoming().cacheKey`.
   - `authorUid` must equal `request.auth.uid` on create; non-owners/non-admins cannot overwrite existing cached lessons (`update` restricted to `isAdmin()` or `existing().authorUid == request.auth.uid` with only `lessonData` and `updatedAt` modifiable).
   - No `list` queries allowed (direct deterministic `get` by key only).
5. **AI Voice Cache (`/ai_voice_cache/{voiceKey}`):**
   - Document IDs must match `^[a-zA-Z0-9_\-]+$` and `size() <= 128`, matching `incoming().voiceKey`.
   - `audioBase64` strictly capped at `<= 450000` bytes/chars so documents never approach the 1MB Firestore limit.
   - `authorUid` must equal `request.auth.uid`; non-owners/non-admins cannot overwrite existing entries.
6. **Student Q&A History (`/student_qa_history/{qaId}`):**
   - `userId` must equal `request.auth.uid` on create and remain immutable on update.
   - `list` queries explicitly enforce `resource.data.userId == request.auth.uid || isAdmin()` on every returned document without `get()`/`exists()` calls.
   - Students may only toggle `bookmarked` (+ `updatedAt`) on updates; `question`, `answer`, `userId`, `id`, and `createdAt` remain immutable.
7. **Temporal Integrity:**
   - Every `create` enforces `createdAt == request.time && updatedAt == request.time`.
   - Every `update` enforces `createdAt == existing().createdAt && updatedAt == request.time`.
8. **Voice Asset Metadata (`/voice_assets/{audioId}`):**
   - Document IDs strictly validate against `^[a-zA-Z0-9_\-]+$`; client updates cannot mutate `audioId`, `authorUid`, or `createdAt`, and non-admins cannot delete or overwrite another author's metadata.
9. **Admin Voice Settings (`/voice_settings/{settingId}`):**
   - Only `isAdmin()` can create, update, delete, or list global voice configuration (`enabledLanguages` restricted to `['as', 'bn', 'hi', 'en']`).
10. **Voice Error Logs (`/voice_errors/{errorId}`) & Storage (`/voice_audio/{audioFile}`):**
   - Logs are immutable (`allow update: if false;`), owner-scoped for reads/lists, and Storage WAV files are capped at 5 MB with verified-user writes only.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)

1. **Identity Spoofing on Q&A Create:** Signed-in user `alice` creates `/student_qa_history/qa_1` with `userId: "bob"`.
2. **Privilege Escalation (Shadow Field on User Create):** Signed-in user `alice` creates `/users/alice` with extra field `isAdmin: true` or `role: "admin"`.
3. **Email Spoofing Admin Bypass:** Attacker signs in with `email: "rezaul.plk@gmail.com"` where `email_verified: false` and tries to read `/users/bob` or write `/admins/attacker`.
4. **PII Blanket Read / Scrape:** Signed-in user `alice` attempts `get` on `/users/bob` or `list` on `/users`.
5. **Client-Trusted Query Bypass on Q&A List:** Signed-in user `alice` runs an unfiltered `list` query on `/student_qa_history` (or `where('userId', '==', 'bob')`).
6. **ID Poisoning (1.5KB Oversized Doc ID):** Attacker creates `/lessons_cache/${"a".repeat(200)}` or doc ID containing invalid characters (`foo/bar$`).
7. **Shadow Update / Ghost Field on Bookmark Toggle:** User `alice` updates `/student_qa_history/qa_alice` adding `verifiedScore: 100` or mutating `answer` alongside `bookmarked`.
8. **Type / Value Poisoning on Whitelisted Update:** User `alice` updates `/student_qa_history/qa_alice` setting `bookmarked: "yes_string"` instead of boolean.
9. **Timestamp Forgery on Create/Update:** User `alice` creates `/student_qa_history/qa_alice` with a backdated client timestamp (`new Date('2020-01-01')`) instead of `request.time`.
10. **Immutable Owner Swap on Update:** User `alice` updates `/lessons_cache/key_1` changing `authorUid` to `"bob"` or `createdAt` to `request.time`.
11. **Denial-of-Wallet Oversized Audio Payload:** User `alice` writes `/ai_voice_cache/v_1` with `audioBase64` of length `900000` (exceeding `450000` maxLength).
12. **Unverified / Unauthenticated Write & List Scraping on Cache:** Unauthenticated caller (or `email_verified: false` caller) tries to `create` `/lessons_cache/x` or `list` `/lessons_cache`.
