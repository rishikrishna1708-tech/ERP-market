import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  getAuth,
  reauthenticateWithCredential,
  setPersistence,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
  type Auth,
  type User,
} from 'firebase/auth';
import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId,
);

const firebaseApp = firebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;

let analyticsPromise: Promise<Analytics | null> | null = null;

async function getBrowserAnalytics(): Promise<Analytics | null> {
  const appInstance = firebaseApp;
  if (!appInstance || !firebaseConfig.measurementId || typeof window === 'undefined') return null;

  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(appInstance) : null))
      .catch(() => null);
  }

  return analyticsPromise;
}

export async function signInUser(email: string, password: string, keepSignedIn: boolean) {
  if (!auth) throw new Error('Firebase is not configured. Check your .env.local file.');

  await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, email, password);

  // Analytics is optional and must never block a successful sign-in.
  void getBrowserAnalytics().then((analytics) => {
    if (analytics) logEvent(analytics, 'login', { method: 'password' });
  });

  return credential.user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured. Check your .env.local file.');
  await sendPasswordResetEmail(auth, email);
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export async function changeCurrentUserPassword(newPassword: string): Promise<User> {
  if (!auth?.currentUser) throw new Error('Firebase session is missing. Sign in again.');
  await updatePassword(auth.currentUser, newPassword);
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function reauthenticateCurrentUser(currentPassword: string): Promise<void> {
  const user = auth?.currentUser;
  if (!user?.email) throw new Error('Firebase session is missing. Sign in again.');
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
}

export function getUserLabel(user: User): string {
  if (user.displayName?.trim()) return user.displayName.trim();
  const emailName = user.email?.split('@')[0];
  return emailName || 'Store team member';
}
