import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  Auth,
  User
} from 'firebase/auth';

export interface VidyaUserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  selectedStandard: number | null;
  isGuest: boolean;
  provider: 'google' | 'password' | 'guest';
  is_pro?: boolean;
  plan_id?: string;
  razorpay_subscription_id?: string;
  pro_expires_at?: string | null;
  subscription_status?: string;
}

const USER_PROFILE_STORAGE_KEY = 'vidyai_user_profile_v1';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || '',
};

const isPlaceholder = (val: string) =>
  !val || val.trim() === '' || val.startsWith('your_');

export const isFirebaseConfigured: boolean =
  !isPlaceholder(firebaseConfig.apiKey) &&
  !isPlaceholder(firebaseConfig.authDomain) &&
  !isPlaceholder(firebaseConfig.projectId);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
  } catch (error) {
    console.warn('Firebase initialization skipped:', error);
    app = null;
    authInstance = null;
    googleProviderInstance = null;
  }
}

export const auth = authInstance;
export const googleProvider = googleProviderInstance;

export function mapFirebaseAuthError(error: any): string {
  const code = error?.code || '';
  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please double-check and try again.';
    case 'auth/user-not-found':
      return 'No account found with this email. Switch to "Create Account" to sign up!';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Your password is too short. Please use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address (for example: student@school.com).';
    case 'auth/popup-closed-by-user':
      return 'The Google sign-in window was closed before finishing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'A sign-in popup is already open. Please complete or close it first.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error detected. Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment before trying again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Console yet. You can use "Continue as Guest" to test right away.';
    default:
      return error?.message || 'Unable to sign in right now. Please try again or continue as Guest.';
  }
}

export function sanitizeStudentDisplayName(rawName?: string | null): string {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower === 'student' || lower === 'guest' || lower === 'aarav patel') {
    return trimmed;
  }
  return trimmed;
}

export function saveUserProfile(profile: VidyaUserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    if (profile.name && !profile.isGuest) {
      localStorage.setItem('vidyai_student_name', profile.name);
    } else if (profile.isGuest && profile.name && profile.name !== 'Guest Student') {
      localStorage.setItem('vidyai_student_name', profile.name);
    } else {
      localStorage.removeItem('vidyai_student_name');
    }

    if (profile.selectedStandard && profile.selectedStandard >= 1 && profile.selectedStandard <= 12) {
      localStorage.setItem('vidyai_standard', profile.selectedStandard.toString());
    }
  } catch (err) {
    console.warn('Could not persist user profile:', err);
  }
}

export function loadSavedUserProfile(): VidyaUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VidyaUserProfile;
    if (!parsed || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearUserProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(USER_PROFILE_STORAGE_KEY);
    localStorage.removeItem('vidyai_student_name');
    localStorage.removeItem('vidyai_standard');
  } catch (err) {
    console.warn('Could not clear user profile:', err);
  }
}

export function buildProfileFromFirebaseUser(
  user: User,
  existingProfile?: VidyaUserProfile | null,
  fallbackName?: string
): VidyaUserProfile {
  const providerId = user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'password';
  const displayName = (user.displayName || fallbackName || user.email?.split('@')[0] || 'GSEB Scholar').trim();
  const preservedStandard =
    existingProfile && existingProfile.uid === user.uid ? existingProfile.selectedStandard : null;

  return {
    uid: user.uid,
    name: displayName,
    email: user.email || '',
    photoURL: user.photoURL || '',
    selectedStandard: preservedStandard,
    isGuest: false,
    provider: providerId,
    is_pro: false,
    plan_id: '',
    razorpay_subscription_id: '',
    pro_expires_at: null,
    subscription_status: 'free',
  };
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!authInstance || !authInstance.currentUser) {
    return null;
  }
  try {
    return await authInstance.currentUser.getIdToken(forceRefresh);
  } catch (err) {
    console.warn('Could not retrieve Firebase ID token:', err);
    return null;
  }
}

export {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
};
export type { User };
