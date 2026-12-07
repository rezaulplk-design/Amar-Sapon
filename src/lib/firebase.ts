import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ExamTrack, LanguageCode, VoiceGender } from '../types/edu';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = (() => {
  try {
    return getStorage(app);
  } catch {
    return null;
  }
})();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return msg.toLowerCase().includes('quota exceeded') || msg.toLowerCase().includes('resource-exhausted');
}

export function isFirebasePermissionError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return lower.includes('missing or insufficient permissions') || lower.includes('permission-denied');
}

export function getFirestoreQuotaConsoleUrl(): string {
  return `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckStarted = false;

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && !connectionCheckStarted) {
  connectionCheckStarted = true;
  void testConnection();
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function syncFirebaseUserProfile(
  fbUser: User,
  prefs: {
    preferredTrack: ExamTrack;
    preferredLanguage: LanguageCode;
    autoTranslateAI: boolean;
  }
): Promise<void> {
  if (!fbUser.emailVerified || !fbUser.email) return;
  const userPath = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  const safeName = (fbUser.displayName || fbUser.email.split('@')[0] || 'Student').trim().slice(0, 120);
  const safeEmail = fbUser.email.trim().slice(0, 254);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: fbUser.uid,
        name: safeName,
        email: safeEmail,
        preferredTrack: prefs.preferredTrack,
        preferredLanguage: prefs.preferredLanguage,
        autoTranslateAI: prefs.autoTranslateAI,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: safeName,
        preferredTrack: prefs.preferredTrack,
        preferredLanguage: prefs.preferredLanguage,
        autoTranslateAI: prefs.autoTranslateAI,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function uploadVoiceAudioToStorage(
  audioId: string,
  wavBytes: Uint8Array
): Promise<string | null> {
  if (!storage || !auth.currentUser?.emailVerified) return null;
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(audioId)) return null;
  try {
    const fileRef = storageRef(storage, `voice_audio/${audioId}.wav`);
    const ab = wavBytes.buffer.slice(
      wavBytes.byteOffset,
      wavBytes.byteOffset + wavBytes.byteLength
    ) as ArrayBuffer;
    await uploadBytes(fileRef, new Blob([ab], { type: 'audio/wav' }), {
      contentType: 'audio/wav',
    });
    return await getDownloadURL(fileRef);
  } catch {
    return null;
  }
}

export async function getVoiceAudioUrlFromStorage(audioId: string): Promise<string | null> {
  if (!storage || !auth.currentUser) return null;
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(audioId)) return null;
  try {
    const fileRef = storageRef(storage, `voice_audio/${audioId}.wav`);
    return await getDownloadURL(fileRef);
  } catch {
    return null;
  }
}

export async function saveVoiceAssetMetadataToFirestore(params: {
  audioId: string;
  language: LanguageCode;
  voiceProvider: string;
  voiceModel: string;
  voiceGender: VoiceGender;
  teacherName: string;
  audioUrl: string;
  firebaseStorageUrl?: string;
  durationSeconds: number;
  byteSize: number;
  textHash: string;
  textPreview?: string;
}): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(params.audioId)) return;
  const docRef = doc(db, 'voice_assets', params.audioId);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        audioId: params.audioId,
        language: params.language,
        voiceProvider: params.voiceProvider.slice(0, 40),
        voiceModel: params.voiceModel.slice(0, 80),
        voiceGender: params.voiceGender,
        teacherName: params.teacherName.slice(0, 80),
        audioUrl: params.audioUrl.slice(0, 500),
        ...(params.firebaseStorageUrl
          ? { firebaseStorageUrl: params.firebaseStorageUrl.slice(0, 800) }
          : {}),
        durationSeconds: Math.max(0, Number(params.durationSeconds || 0)),
        byteSize: Math.max(0, Math.round(Number(params.byteSize || 0))),
        format: 'audio/wav',
        textHash: params.textHash.slice(0, 64),
        ...(params.textPreview ? { textPreview: params.textPreview.slice(0, 200) } : {}),
        authorUid: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (params.firebaseStorageUrl) {
      await updateDoc(docRef, {
        firebaseStorageUrl: params.firebaseStorageUrl.slice(0, 800),
        audioUrl: params.audioUrl.slice(0, 500),
        durationSeconds: Math.max(0, Number(params.durationSeconds || 0)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // non-fatal mirror fallback
  }
}

export async function logVoiceErrorToFirestore(params: {
  code: string;
  language: LanguageCode;
  message: string;
}): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const errorId = `verr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'voice_errors', errorId), {
      errorId,
      code: params.code.slice(0, 48),
      language: params.language,
      message: params.message.slice(0, 400),
      userId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal diagnostic mirror
  }
}

