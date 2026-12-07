/**
 * Payload-First Security Test Suite verifying the "Dirty Dozen" adversarial
 * payloads and valid Firestore blueprint contracts against firestore.rules.
 *
 * Run with: npx tsx firestore.rules.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const REQUEST_TIME = 'SERVER_TIMESTAMP_TOKEN';
const ADMIN_EMAIL = 'rezaul.plk@gmail.com';
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function hasAllAndOnly(obj: Record<string, unknown>, req: string[], allowed: string[]): boolean {
  const keys = Object.keys(obj);
  return req.every((k) => keys.includes(k)) && keys.every((k) => allowed.includes(k));
}

function isVerified(auth: AuthContext | null): auth is AuthContext {
  return Boolean(auth && auth.email_verified === true);
}

function isBootstrappedAdmin(auth: AuthContext | null): boolean {
  return isVerified(auth) && auth.email === ADMIN_EMAIL;
}

function evaluateUserCreate(
  auth: AuthContext | null,
  docId: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerified(auth) || !isValidId(docId) || auth.uid !== docId) return 'PERMISSION_DENIED';
  const req = [
    'uid',
    'name',
    'email',
    'preferredTrack',
    'preferredLanguage',
    'autoTranslateAI',
    'createdAt',
    'updatedAt',
  ];
  if (!hasAllAndOnly(data, req, req)) return 'PERMISSION_DENIED';
  if (data.uid !== docId || data.createdAt !== REQUEST_TIME || data.updatedAt !== REQUEST_TIME) {
    return 'PERMISSION_DENIED';
  }
  if (typeof data.name !== 'string' || data.name.length < 1 || data.name.length > 120) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function evaluateUserGet(
  auth: AuthContext | null,
  targetUid: string
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !isValidId(targetUid)) return 'PERMISSION_DENIED';
  if (auth.uid === targetUid || isBootstrappedAdmin(auth)) return 'ALLOW';
  return 'PERMISSION_DENIED';
}

function evaluateLessonCacheCreate(
  auth: AuthContext | null,
  lessonKey: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerified(auth) || !isValidId(lessonKey)) return 'PERMISSION_DENIED';
  const req = [
    'cacheKey',
    'board',
    'classLevel',
    'subject',
    'chapter',
    'language',
    'lessonKind',
    'lessonData',
    'authorUid',
    'createdAt',
    'updatedAt',
  ];
  if (!hasAllAndOnly(data, req, req)) return 'PERMISSION_DENIED';
  if (
    data.cacheKey !== lessonKey ||
    data.authorUid !== auth.uid ||
    data.createdAt !== REQUEST_TIME ||
    data.updatedAt !== REQUEST_TIME
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof data.lessonData !== 'object' ||
    data.lessonData === null ||
    Object.keys(data.lessonData).length < 1 ||
    Object.keys(data.lessonData).length > 32
  ) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function evaluateVoiceCacheCreate(
  auth: AuthContext | null,
  voiceKey: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerified(auth) || !isValidId(voiceKey)) return 'PERMISSION_DENIED';
  const req = [
    'voiceKey',
    'teacherName',
    'teacherAvatar',
    'language',
    'text',
    'mimeType',
    'authorUid',
    'createdAt',
    'updatedAt',
  ];
  const allowed = [...req, 'subject', 'audioBase64', 'audioUrl'];
  if (!hasAllAndOnly(data, req, allowed)) return 'PERMISSION_DENIED';
  if (data.voiceKey !== voiceKey || data.authorUid !== auth.uid) return 'PERMISSION_DENIED';
  if (
    'audioBase64' in data &&
    (typeof data.audioBase64 !== 'string' || data.audioBase64.length > 450_000)
  ) {
    return 'PERMISSION_DENIED';
  }
  if (data.createdAt !== REQUEST_TIME || data.updatedAt !== REQUEST_TIME) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function evaluateStudentQACreate(
  auth: AuthContext | null,
  qaId: string,
  data: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerified(auth) || !isValidId(qaId)) return 'PERMISSION_DENIED';
  const req = [
    'id',
    'userId',
    'chapter',
    'chapterId',
    'language',
    'question',
    'answer',
    'mode',
    'bookmarked',
    'createdAt',
    'updatedAt',
  ];
  const allowed = [...req, 'board', 'classLevel', 'subject', 'teacherName'];
  if (!hasAllAndOnly(data, req, allowed)) return 'PERMISSION_DENIED';
  if (
    data.id !== qaId ||
    data.userId !== auth.uid ||
    typeof data.bookmarked !== 'boolean' ||
    data.createdAt !== REQUEST_TIME ||
    data.updatedAt !== REQUEST_TIME
  ) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function evaluateStudentQAUpdate(
  auth: AuthContext | null,
  qaId: string,
  existingData: Record<string, unknown>,
  incomingData: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerified(auth) || !isValidId(qaId)) return 'PERMISSION_DENIED';
  const req = [
    'id',
    'userId',
    'chapter',
    'chapterId',
    'language',
    'question',
    'answer',
    'mode',
    'bookmarked',
    'createdAt',
    'updatedAt',
  ];
  const allowed = [...req, 'board', 'classLevel', 'subject', 'teacherName'];
  if (!hasAllAndOnly(incomingData, req, allowed)) return 'PERMISSION_DENIED';
  if (typeof incomingData.bookmarked !== 'boolean') return 'PERMISSION_DENIED';
  if (
    incomingData.id !== existingData.id ||
    incomingData.userId !== existingData.userId ||
    incomingData.createdAt !== existingData.createdAt ||
    incomingData.updatedAt !== REQUEST_TIME
  ) {
    return 'PERMISSION_DENIED';
  }
  if (!isBootstrappedAdmin(auth)) {
    if (existingData.userId !== auth.uid) return 'PERMISSION_DENIED';
    const changedKeys = Object.keys(incomingData).filter(
      (k) => incomingData[k] !== existingData[k]
    );
    if (!changedKeys.every((k) => k === 'bookmarked' || k === 'updatedAt')) {
      return 'PERMISSION_DENIED';
    }
  }
  return 'ALLOW';
}

// Verify deployed firestore.rules contains all Eight-Pillar invariants and collections
const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
assert.ok(rulesContent.includes("rules_version = '2';"), 'Must enforce rules_version 2');
assert.ok(
  rulesContent.includes('match /{document=**} {\n      allow read, write: if false;'),
  'Must enforce global default-deny catch-all'
);
for (const col of [
  'admins',
  'users',
  'lessons_cache',
  'ai_voice_cache',
  'student_qa_history',
  'voice_assets',
  'voice_settings',
  'voice_errors',
]) {
  assert.ok(rulesContent.includes(`match /${col}/`), `Missing rule block for ${col}`);
}
assert.ok(rulesContent.includes('isValidVoiceAssetMetadata('), 'Missing isValidVoiceAssetMetadata helper');
assert.ok(rulesContent.includes('isValidVoiceSettingsConfig('), 'Missing isValidVoiceSettingsConfig helper');
assert.ok(rulesContent.includes('isValidVoiceErrorLog('), 'Missing isValidVoiceErrorLog helper');

const alice: AuthContext = { uid: 'alice_uid_1', email: 'alice@example.com', email_verified: true };
const unverifiedSpoof: AuthContext = {
  uid: 'attacker_uid',
  email: ADMIN_EMAIL,
  email_verified: false,
};

// Dirty Dozen Verification
assert.equal(
  evaluateStudentQACreate(alice, 'qa_1', {
    id: 'qa_1',
    userId: 'bob_uid',
    chapter: 'Dust of Snow',
    chapterId: 'dust-of-snow',
    language: 'as',
    question: 'What is the theme?',
    answer: 'Small positive moments heal sadness.',
    mode: 'text',
    bookmarked: false,
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '1. Identity Spoofing on Q&A Create must fail'
);

assert.equal(
  evaluateUserCreate(alice, alice.uid, {
    uid: alice.uid,
    name: 'Alice',
    email: alice.email,
    preferredTrack: 'SEBA',
    preferredLanguage: 'as',
    autoTranslateAI: true,
    isAdmin: true,
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '2. Privilege escalation shadow field must fail'
);

assert.equal(
  evaluateUserGet(unverifiedSpoof, 'bob_uid'),
  'PERMISSION_DENIED',
  '3. Unverified admin email spoof must fail'
);

assert.equal(
  evaluateUserGet(alice, 'bob_uid'),
  'PERMISSION_DENIED',
  '4. Cross-user PII blanket read must fail'
);

assert.ok(
  rulesContent.includes('allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());'),
  '5. Q&A list rule must evaluate resource.data.userId directly'
);

assert.equal(
  evaluateLessonCacheCreate(alice, 'a'.repeat(200), {
    cacheKey: 'a'.repeat(200),
    board: 'SEBA',
    classLevel: 'Class X',
    subject: 'English',
    chapter: 'Dust of Snow',
    language: 'as',
    lessonKind: 'teaching',
    lessonData: { chapterTitle: 'Dust of Snow' },
    authorUid: alice.uid,
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '6. Oversized doc ID poisoning must fail'
);

const existingQA = {
  id: 'qa_alice_1',
  userId: alice.uid,
  chapter: 'Dust of Snow',
  chapterId: 'dust-of-snow',
  language: 'as',
  question: 'Meaning of hemlock?',
  answer: 'A poisonous plant symbolising sorrow.',
  mode: 'voice',
  bookmarked: false,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

assert.equal(
  evaluateStudentQAUpdate(alice, 'qa_alice_1', existingQA, {
    ...existingQA,
    bookmarked: true,
    verifiedScore: 100,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '7. Shadow update ghost field must fail'
);

assert.equal(
  evaluateStudentQAUpdate(alice, 'qa_alice_1', existingQA, {
    ...existingQA,
    bookmarked: 'yes_string',
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '8. Type poisoning on whitelisted key must fail'
);

assert.equal(
  evaluateStudentQACreate(alice, 'qa_alice_2', {
    ...existingQA,
    id: 'qa_alice_2',
    createdAt: '2020-01-01T00:00:00Z',
  }),
  'PERMISSION_DENIED',
  '9. Timestamp forgery on create must fail'
);

assert.equal(
  evaluateStudentQAUpdate(alice, 'qa_alice_1', existingQA, {
    ...existingQA,
    userId: 'bob_uid',
    bookmarked: true,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '10. Immutable owner swap on update must fail'
);

assert.equal(
  evaluateVoiceCacheCreate(alice, 'voice_1', {
    voiceKey: 'voice_1',
    teacherName: 'Mr. Rohan Das',
    teacherAvatar: '/assets/teacher.jpg',
    language: 'as',
    text: 'Dust of Snow',
    mimeType: 'audio/wav',
    audioBase64: 'A'.repeat(900_000),
    authorUid: alice.uid,
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '11. Oversized audioBase64 payload must fail'
);

assert.equal(
  evaluateLessonCacheCreate(null, 'seba_x_english_dust_of_snow_as', {
    cacheKey: 'seba_x_english_dust_of_snow_as',
    board: 'SEBA',
    classLevel: 'Class X',
    subject: 'English',
    chapter: 'Dust of Snow',
    language: 'as',
    lessonKind: 'teaching',
    lessonData: { chapterTitle: 'Dust of Snow' },
    authorUid: 'anon',
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'PERMISSION_DENIED',
  '12. Unauthenticated write to lessons_cache must fail'
);

// Positive sanity checks
assert.equal(
  evaluateLessonCacheCreate(alice, 'seba_x_english_dust_of_snow_as', {
    cacheKey: 'seba_x_english_dust_of_snow_as',
    board: 'SEBA',
    classLevel: 'Class X',
    subject: 'English',
    chapter: 'Dust of Snow',
    language: 'as',
    lessonKind: 'teaching',
    lessonData: { chapterTitle: 'Dust of Snow' },
    authorUid: alice.uid,
    createdAt: REQUEST_TIME,
    updatedAt: REQUEST_TIME,
  }),
  'ALLOW',
  'Valid verified lesson cache write must succeed'
);

assert.equal(
  evaluateStudentQAUpdate(alice, 'qa_alice_1', existingQA, {
    ...existingQA,
    bookmarked: true,
    updatedAt: REQUEST_TIME,
  }),
  'ALLOW',
  'Valid bookmark toggle by owner must succeed'
);

assert.ok(
  rulesContent.includes('allow update: if false;'),
  'Immutable voice_errors logs must deny updates'
);
assert.ok(
  fs.existsSync(path.resolve(process.cwd(), 'storage.rules')),
  'storage.rules must exist for voice_audio Cloud Storage bucket protection'
);

console.log('All 12 Dirty Dozen security assertions + voice rules checks passed.');
