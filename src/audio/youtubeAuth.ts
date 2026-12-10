import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const YOUTUBE_READONLY_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope(YOUTUBE_READONLY_SCOPE);
provider.setCustomParameters({
  include_granted_scopes: 'true',
  prompt: 'select_account',
});

// OAuth access token lives strictly in JS memory (never persisted to localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export interface YouTubeAuthUser {
  uid: string;
  displayName: string;
  email: string;
}

function mapFirebaseUser(user: User): YouTubeAuthUser {
  return {
    uid: user.uid,
    displayName: (user.displayName || user.email || 'Driver').slice(0, 64),
    email: (user.email || '').slice(0, 96),
  };
}

export function initYouTubeAuthListener(
  onAuthenticated: (user: YouTubeAuthUser, accessToken: string | null) => void,
  onSignedOut: () => void,
): Unsubscribe {
  void getRedirectResult(auth)
    .then((result) => {
      if (!result) return;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
        onAuthenticated(mapFirebaseUser(result.user), cachedAccessToken);
      }
    })
    .catch(() => {
      // Ignore redirect errors on initial passive check
    });

  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthenticated(mapFirebaseUser(user), cachedAccessToken);
      } else if (!isSigningIn) {
        // Firebase session persisted, but in-memory OAuth Bearer token requires fresh interactive grant if absent
        onAuthenticated(mapFirebaseUser(user), null);
      }
    } else {
      cachedAccessToken = null;
      onSignedOut();
    }
  });
}

export async function signInWithGoogleYouTube(): Promise<{
  user: YouTubeAuthUser;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in completed, but YouTube read permission was not granted.');
    }
    cachedAccessToken = credential.accessToken;
    return {
      user: mapFirebaseUser(result.user),
      accessToken: cachedAccessToken,
    };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      throw new Error('Redirecting to Google sign-in...');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getInMemoryYouTubeToken(): string | null {
  return cachedAccessToken;
}

export async function signOutYouTube(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}
