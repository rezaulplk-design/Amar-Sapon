import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebasePermissionError,
  isFirestoreQuotaError,
  OperationType,
} from '../lib/firebase';
import type {
  AITeachingLesson,
  BilingualLessonPayload,
  CachedPresentationScene,
  ExamTrack,
  SpeechLanguageCode,
} from '../types/edu';
import {
  sanitizeBilingualLesson,
  sanitizePresentationScenes,
  sanitizeTeachingLesson,
} from './lessonSanitizer';

const IDB_NAME = 'amar_sapon_cache_v1';
const IDB_VERSION = 1;
const STORE_LESSONS = 'lessons_cache';
const STORE_VOICE = 'ai_voice_cache';
const STORE_QA = 'student_qa_history';
const LS_LESSON_PREFIX = 'as_lesson_v1_';
const LS_PRES_PREFIX = 'as_pres_v1_';
const LS_QA_KEY = 'as_student_qa_v1';

export interface StoredLessonRecord {
  cacheKey: string;
  board: string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  lessonKind: 'teaching' | 'bilingual';
  lessonData: AITeachingLesson | BilingualLessonPayload;
  cachedAt: string;
}

export interface StoredVoiceRecord {
  voiceKey: string;
  subject: string;
  teacherName: string;
  teacherAvatar: string;
  language: SpeechLanguageCode;
  text: string;
  mimeType: string;
  audioBase64: string;
  audioId?: string;
  audioUrl?: string;
  durationSeconds?: number;
  cachedAt: string;
}

export interface StudentQAHistoryItem {
  id: string;
  userId: string;
  board?: string;
  classLevel?: string;
  subject?: string;
  chapter: string;
  chapterId: string;
  language: SpeechLanguageCode;
  question: string;
  answer: string;
  mode: 'voice' | 'text';
  bookmarked: boolean;
  teacherName?: string;
  createdAt: string;
  updatedAt: string;
}

function fnv1aHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function sanitizeSegment(raw: string, fallback: string): string {
  const cleaned = String(raw || fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

/**
 * Generates a deterministic cache key `${board}_${class}_${subject}_${chapter}_${language}`
 * sanitized to match Firestore's `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
 */
export function buildLessonCacheKey(params: {
  board: string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  lessonKind?: 'teaching' | 'bilingual';
}): string {
  const rawCanonical = `${params.board}_${params.classLevel}_${params.subject}_${params.chapter}${
    params.lessonKind === 'bilingual' ? '_bilingual' : ''
  }_${params.language}`;
  const b = sanitizeSegment(params.board, 'board').slice(0, 16);
  const c = sanitizeSegment(params.classLevel, 'class').slice(0, 20);
  const s = sanitizeSegment(params.subject, 'subject').slice(0, 24);
  const ch = sanitizeSegment(params.chapter, 'chapter').slice(0, 32);
  const kindTag = params.lessonKind === 'bilingual' ? '_bi' : '';
  const l = sanitizeSegment(params.language, 'en').slice(0, 8);
  const hash = fnv1aHash(rawCanonical);
  const key = `${b}_${c}_${s}_${ch}${kindTag}_${l}_${hash}`;
  return key.slice(0, 128);
}

export function buildVoiceCacheKey(
  language: SpeechLanguageCode,
  normalizedText: string,
  subject?: string
): string {
  const s = sanitizeSegment(subject || 'general', 'general').slice(0, 20);
  const l = sanitizeSegment(language, 'en').slice(0, 8);
  const h1 = fnv1aHash(`${language}::${normalizedText}`);
  const h2 = fnv1aHash(`${normalizedText}::${normalizedText.length}`);
  return `v_${l}_${s}_${h1}_${h2}`.slice(0, 128);
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_LESSONS)) {
          database.createObjectStore(STORE_LESSONS, { keyPath: 'cacheKey' });
        }
        if (!database.objectStoreNames.contains(STORE_VOICE)) {
          database.createObjectStore(STORE_VOICE, { keyPath: 'voiceKey' });
        }
        if (!database.objectStoreNames.contains(STORE_QA)) {
          const qaStore = database.createObjectStore(STORE_QA, { keyPath: 'id' });
          qaStore.createIndex('chapterId', 'chapterId', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const database = await openCacheDb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const database = await openCacheDb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const database = await openCacheDb();
  if (!database) return [];
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function readLocalStorageLesson(cacheKey: string): StoredLessonRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${LS_LESSON_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLessonRecord;
    return parsed?.lessonData ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalStorageLesson(record: StoredLessonRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(record);
    if (serialized.length > 400_000) return;
    window.localStorage.setItem(`${LS_LESSON_PREFIX}${record.cacheKey}`, serialized);
  } catch {
    // Prune oldest cached lesson keys if localStorage is near quota
    try {
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(LS_LESSON_PREFIX)) keys.push(k);
      }
      keys.slice(0, 6).forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem(`${LS_LESSON_PREFIX}${record.cacheKey}`, JSON.stringify(record));
    } catch {
      // IndexedDB remains primary local store
    }
  }
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

function canWriteToFirestore(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified === true);
}

function sanitizeCachedLessonPayload<T extends AITeachingLesson | BilingualLessonPayload>(
  data: T,
  lessonKind: 'teaching' | 'bilingual'
): T {
  return (
    lessonKind === 'bilingual'
      ? sanitizeBilingualLesson(data as BilingualLessonPayload)
      : sanitizeTeachingLesson(data as AITeachingLesson)
  ) as T;
}

/**
 * Cache-First Lesson Lookup:
 * 1. Synchronous localStorage check (<2ms)
 * 2. IndexedDB check (<10ms)
 * 3. Firebase Firestore `lessons_cache/{lessonKey}` check (when authenticated)
 */
export async function getCachedLessonFirst<T extends AITeachingLesson | BilingualLessonPayload>(params: {
  board: ExamTrack | string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  lessonKind: 'teaching' | 'bilingual';
}): Promise<{ lesson: T; source: 'local' | 'firestore' } | null> {
  const cacheKey = buildLessonCacheKey(params);

  const lsHit = readLocalStorageLesson(cacheKey);
  if (lsHit?.lessonData) {
    return {
      lesson: sanitizeCachedLessonPayload(lsHit.lessonData as T, params.lessonKind),
      source: 'local',
    };
  }

  const idbHit = await idbGet<StoredLessonRecord>(STORE_LESSONS, cacheKey);
  if (idbHit?.lessonData) {
    const cleanLesson = sanitizeCachedLessonPayload(idbHit.lessonData as T, params.lessonKind);
    writeLocalStorageLesson({ ...idbHit, lessonData: cleanLesson });
    return { lesson: cleanLesson, source: 'local' };
  }

  if (!auth.currentUser) {
    return null;
  }

  const path = `lessons_cache/${cacheKey}`;
  try {
    const snap = await getDoc(doc(db, 'lessons_cache', cacheKey));
    if (snap.exists()) {
      const data = snap.data() as { lessonData?: T };
      if (data?.lessonData) {
        const cleanLesson = sanitizeCachedLessonPayload(data.lessonData, params.lessonKind);
        const record: StoredLessonRecord = {
          cacheKey,
          board: String(params.board).slice(0, 32),
          classLevel: params.classLevel.slice(0, 64),
          subject: params.subject.slice(0, 100),
          chapter: params.chapter.slice(0, 120),
          language: params.language,
          lessonKind: params.lessonKind,
          lessonData: cleanLesson,
          cachedAt: new Date().toISOString(),
        };
        await idbPut(STORE_LESSONS, record);
        writeLocalStorageLesson(record);
        return { lesson: cleanLesson, source: 'firestore' };
      }
    }
  } catch (error) {
    if (isFirebasePermissionError(error)) {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        return null;
      }
    }
    if (isFirestoreQuotaError(error)) {
      console.warn('Firestore quota exceeded while reading lessons_cache; continuing with local cache.');
    }
  }

  return null;
}

export async function saveLessonToCacheAndFirestore(params: {
  board: ExamTrack | string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  lessonKind: 'teaching' | 'bilingual';
  lessonData: AITeachingLesson | BilingualLessonPayload;
}): Promise<void> {
  const cacheKey = buildLessonCacheKey(params);
  const cleanedLesson = stripUndefinedDeep(
    sanitizeCachedLessonPayload(params.lessonData, params.lessonKind)
  );

  const record: StoredLessonRecord = {
    cacheKey,
    board: String(params.board || 'SEBA').trim().slice(0, 32),
    classLevel: String(params.classLevel || 'Standard').trim().slice(0, 64),
    subject: String(params.subject || 'Subject').trim().slice(0, 100),
    chapter: String(params.chapter || 'Chapter').trim().slice(0, 120),
    language: params.language,
    lessonKind: params.lessonKind,
    lessonData: cleanedLesson,
    cachedAt: new Date().toISOString(),
  };

  writeLocalStorageLesson(record);
  await idbPut(STORE_LESSONS, record);

  if (!canWriteToFirestore() || !auth.currentUser) {
    return;
  }

  // Enforce 1MB Firestore ceiling conservatively
  const payloadBytes = JSON.stringify(cleanedLesson).length;
  if (payloadBytes > 800_000) {
    return;
  }

  const ref = doc(db, 'lessons_cache', cacheKey);
  const path = `lessons_cache/${cacheKey}`;

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        cacheKey,
        board: record.board,
        classLevel: record.classLevel,
        subject: record.subject,
        chapter: record.chapter,
        language: record.language,
        lessonKind: record.lessonKind,
        lessonData: cleanedLesson,
        authorUid: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data() as { authorUid?: string };
      if (existingData?.authorUid === auth.currentUser.uid) {
        await updateDoc(ref, {
          lessonData: cleanedLesson,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    if (isFirebasePermissionError(error)) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Ignore background cache permission mismatch if created by another user
      }
    } else if (isFirestoreQuotaError(error)) {
      console.warn('Firestore quota exceeded while writing lessons_cache.');
    }
  }
}

export interface StoredPresentationRecord {
  cacheKey: string;
  fingerprint: string;
  scenes: CachedPresentationScene[];
  cachedAt: string;
}

export function buildPresentationCacheKey(params: {
  board: string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
}): string {
  return `pres_${buildLessonCacheKey({
    ...params,
    lessonKind: 'teaching',
  })}`.slice(0, 128);
}

export async function getCachedPresentationScenesFirst(params: {
  board: ExamTrack | string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  fingerprint: string;
}): Promise<CachedPresentationScene[] | null> {
  const presKey = buildPresentationCacheKey(params);

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(`${LS_PRES_PREFIX}${presKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredPresentationRecord;
        if (
          parsed?.fingerprint === params.fingerprint &&
          Array.isArray(parsed.scenes) &&
          parsed.scenes.length > 0
        ) {
          return sanitizePresentationScenes(parsed.scenes) || parsed.scenes;
        }
      }
    } catch {
      // fall through to IndexedDB
    }
  }

  const idbHit = await idbGet<StoredPresentationRecord>(STORE_LESSONS, presKey);
  if (
    idbHit?.fingerprint === params.fingerprint &&
    Array.isArray(idbHit.scenes) &&
    idbHit.scenes.length > 0
  ) {
    return sanitizePresentationScenes(idbHit.scenes) || idbHit.scenes;
  }

  return null;
}

export async function savePresentationScenesToCache(params: {
  board: ExamTrack | string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: SpeechLanguageCode;
  fingerprint: string;
  scenes: CachedPresentationScene[];
  lessonData?: AITeachingLesson;
}): Promise<void> {
  if (!params.scenes || params.scenes.length === 0) return;
  const presKey = buildPresentationCacheKey(params);
  const cleanedScenes = stripUndefinedDeep(sanitizePresentationScenes(params.scenes) || params.scenes);

  const record: StoredPresentationRecord = {
    cacheKey: presKey,
    fingerprint: params.fingerprint,
    scenes: cleanedScenes,
    cachedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(record);
      if (serialized.length <= 350_000) {
        window.localStorage.setItem(`${LS_PRES_PREFIX}${presKey}`, serialized);
      }
    } catch {
      // IndexedDB remains primary local store
    }
  }

  await idbPut(STORE_LESSONS, record);

  if (params.lessonData) {
    void saveLessonToCacheAndFirestore({
      board: params.board,
      classLevel: params.classLevel,
      subject: params.subject,
      chapter: params.chapter,
      language: params.language,
      lessonKind: 'teaching',
      lessonData: {
        ...params.lessonData,
        presentationScenes: cleanedScenes,
      },
    });
  }
}

export async function getCachedVoiceClipFirst(params: {
  language: SpeechLanguageCode;
  text: string;
  subject?: string;
}): Promise<StoredVoiceRecord | null> {
  const voiceKey = buildVoiceCacheKey(params.language, params.text, params.subject);

  const idbHit = await idbGet<StoredVoiceRecord>(STORE_VOICE, voiceKey);
  if (idbHit?.audioBase64) {
    return idbHit;
  }

  if (!auth.currentUser) {
    return null;
  }

  const path = `ai_voice_cache/${voiceKey}`;
  try {
    const snap = await getDoc(doc(db, 'ai_voice_cache', voiceKey));
    if (snap.exists()) {
      const data = snap.data() as Partial<StoredVoiceRecord>;
      if (data?.audioBase64) {
        const record: StoredVoiceRecord = {
          voiceKey,
          subject: String(data.subject || params.subject || 'General').slice(0, 100),
          teacherName: String(data.teacherName || 'Amar Sapon Voice Narrator'),
          teacherAvatar: String(data.teacherAvatar || 'slideshow'),
          language: params.language,
          text: String(data.text || params.text).slice(0, 1200),
          mimeType: String(data.mimeType || 'audio/wav').slice(0, 40),
          audioBase64: data.audioBase64,
          ...(data.audioUrl ? { audioUrl: data.audioUrl } : {}),
          cachedAt: new Date().toISOString(),
        };
        await idbPut(STORE_VOICE, record);
        return record;
      }
    }
  } catch (error) {
    if (isFirebasePermissionError(error)) {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        return null;
      }
    }
  }

  return null;
}

export async function saveVoiceClipToCacheAndFirestore(params: {
  language: SpeechLanguageCode;
  text: string;
  mimeType: string;
  audioBase64: string;
  audioId?: string;
  audioUrl?: string;
  durationSeconds?: number;
  subject?: string;
  teacherName?: string;
  teacherAvatar?: string;
}): Promise<void> {
  const voiceKey = buildVoiceCacheKey(params.language, params.text, params.subject);
  const safeText = params.text.trim().slice(0, 1200);
  if (!safeText || !params.audioBase64) return;

  const record: StoredVoiceRecord = {
    voiceKey,
    subject: String(params.subject || 'General').trim().slice(0, 100),
    teacherName: String(params.teacherName || 'Amar Sapon Voice Narrator').trim().slice(0, 80),
    teacherAvatar: String(params.teacherAvatar || 'slideshow').trim().slice(0, 240),
    language: params.language,
    text: safeText,
    mimeType: String(params.mimeType || 'audio/wav').trim().slice(0, 40),
    audioBase64: params.audioBase64,
    ...(params.audioId ? { audioId: params.audioId } : {}),
    ...(params.audioUrl ? { audioUrl: params.audioUrl } : {}),
    ...(typeof params.durationSeconds === 'number' ? { durationSeconds: params.durationSeconds } : {}),
    cachedAt: new Date().toISOString(),
  };

  await idbPut(STORE_VOICE, record);

  if (!canWriteToFirestore() || !auth.currentUser) {
    return;
  }

  // Respect firestore.rules & firebase-blueprint.json maxLength (450,000)
  if (params.audioBase64.length > 450_000) {
    return;
  }

  const ref = doc(db, 'ai_voice_cache', voiceKey);
  const path = `ai_voice_cache/${voiceKey}`;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        voiceKey,
        subject: record.subject,
        teacherName: record.teacherName,
        teacherAvatar: record.teacherAvatar,
        language: record.language,
        text: record.text,
        mimeType: record.mimeType,
        audioBase64: record.audioBase64,
        authorUid: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (isFirebasePermissionError(error)) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Ignore background cache collision if already populated by another verified student
      }
    }
  }
}

function readLocalQAList(): StudentQAHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LS_QA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudentQAHistoryItem[]) : [];
  } catch {
    return [];
  }
}

function writeLocalQAList(items: StudentQAHistoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_QA_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // ignore storage pressure
  }
}

function sanitizeQAId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `qa_${Date.now()}`;
}

export async function loadChapterQAHistory(params: {
  chapterId: string;
  userId?: string;
}): Promise<StudentQAHistoryItem[]> {
  const localLs = readLocalQAList();
  const localIdb = await idbGetAll<StudentQAHistoryItem>(STORE_QA);
  const mergedMap = new Map<string, StudentQAHistoryItem>();

  for (const item of [...localLs, ...localIdb]) {
    if (item && item.chapterId === params.chapterId) {
      mergedMap.set(item.id, item);
    }
  }

  if (auth.currentUser) {
    const uid = auth.currentUser.uid;
    const path = 'student_qa_history';
    try {
      const q = query(
        collection(db, 'student_qa_history'),
        where('userId', '==', uid),
        where('chapterId', '==', params.chapterId.slice(0, 128))
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const createdIso =
          typeof (d.createdAt as { toDate?: () => Date })?.toDate === 'function'
            ? (d.createdAt as { toDate: () => Date }).toDate().toISOString()
            : new Date().toISOString();
        const updatedIso =
          typeof (d.updatedAt as { toDate?: () => Date })?.toDate === 'function'
            ? (d.updatedAt as { toDate: () => Date }).toDate().toISOString()
            : createdIso;
        const entry: StudentQAHistoryItem = {
          id: String(d.id || docSnap.id),
          userId: String(d.userId || uid),
          board: d.board ? String(d.board) : undefined,
          classLevel: d.classLevel ? String(d.classLevel) : undefined,
          subject: d.subject ? String(d.subject) : undefined,
          chapter: String(d.chapter || ''),
          chapterId: String(d.chapterId || params.chapterId),
          language: (d.language as SpeechLanguageCode) || 'en',
          question: String(d.question || ''),
          answer: String(d.answer || ''),
          mode: d.mode === 'voice' ? 'voice' : 'text',
          bookmarked: Boolean(d.bookmarked),
          teacherName: d.teacherName ? String(d.teacherName) : undefined,
          createdAt: createdIso,
          updatedAt: updatedIso,
        };
        mergedMap.set(entry.id, entry);
      });
    } catch (error) {
      if (isFirebasePermissionError(error)) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // keep local history if permission denied
        }
      }
    }
  }

  return Array.from(mergedMap.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export async function saveStudentQAEntry(params: {
  id?: string;
  userId?: string;
  board?: string;
  classLevel?: string;
  subject?: string;
  chapter: string;
  chapterId: string;
  language: SpeechLanguageCode;
  question: string;
  answer: string;
  mode: 'voice' | 'text';
  bookmarked?: boolean;
  teacherName?: string;
}): Promise<StudentQAHistoryItem> {
  const nowIso = new Date().toISOString();
  const firebaseUid = auth.currentUser?.uid;
  const effectiveUserId = sanitizeQAId(firebaseUid || params.userId || 'guest_student');
  const id = sanitizeQAId(params.id || `qa_${Date.now()}_${fnv1aHash(params.question)}`);

  const entry: StudentQAHistoryItem = {
    id,
    userId: effectiveUserId,
    board: params.board ? params.board.slice(0, 32) : undefined,
    classLevel: params.classLevel ? params.classLevel.slice(0, 64) : undefined,
    subject: params.subject ? params.subject.slice(0, 100) : undefined,
    chapter: params.chapter.trim().slice(0, 160) || 'Chapter',
    chapterId: params.chapterId.trim().slice(0, 128) || 'chapter',
    language: params.language,
    question: params.question.trim().slice(0, 2000) || 'Question',
    answer: params.answer.trim().slice(0, 8000) || 'Answer',
    mode: params.mode,
    bookmarked: Boolean(params.bookmarked),
    teacherName: (params.teacherName || 'Amar Sapon Voice Narrator').slice(0, 80),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await idbPut(STORE_QA, entry);
  const currentList = readLocalQAList().filter((item) => item.id !== entry.id);
  writeLocalQAList([...currentList, entry]);

  if (canWriteToFirestore() && auth.currentUser) {
    const path = `student_qa_history/${entry.id}`;
    const docPayload: Record<string, unknown> = {
      id: entry.id,
      userId: auth.currentUser.uid,
      chapter: entry.chapter,
      chapterId: entry.chapterId,
      language: entry.language,
      question: entry.question,
      answer: entry.answer,
      mode: entry.mode,
      bookmarked: entry.bookmarked,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (entry.board) docPayload.board = entry.board;
    if (entry.classLevel) docPayload.classLevel = entry.classLevel;
    if (entry.subject) docPayload.subject = entry.subject;
    if (entry.teacherName) docPayload.teacherName = entry.teacherName;

    try {
      await setDoc(doc(db, 'student_qa_history', entry.id), docPayload);
    } catch (error) {
      if (isFirebasePermissionError(error)) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  }

  return entry;
}

export async function updateStudentQABookmark(
  entry: StudentQAHistoryItem,
  bookmarked: boolean
): Promise<StudentQAHistoryItem> {
  const updated: StudentQAHistoryItem = {
    ...entry,
    bookmarked,
    updatedAt: new Date().toISOString(),
  };

  await idbPut(STORE_QA, updated);
  const currentList = readLocalQAList().map((item) => (item.id === updated.id ? updated : item));
  writeLocalQAList(currentList);

  if (canWriteToFirestore() && auth.currentUser && entry.userId === auth.currentUser.uid) {
    const path = `student_qa_history/${entry.id}`;
    try {
      await updateDoc(doc(db, 'student_qa_history', entry.id), {
        bookmarked,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isFirebasePermissionError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  }

  return updated;
}
