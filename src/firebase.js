import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { FIREBASE_CONFIG_STATUS } from './config/appConfig';

let app = null;
let auth = null;
let db = null;
let firebaseInitError = FIREBASE_CONFIG_STATUS.errorMessage;

if (!FIREBASE_CONFIG_STATUS.ok || !FIREBASE_CONFIG_STATUS.config) {
  console.error(
    '[MangalMart Config] Firebase is NOT configured for this build.',
    {
      missingKeys: FIREBASE_CONFIG_STATUS.missingKeys,
      errorMessage: FIREBASE_CONFIG_STATUS.errorMessage,
    }
  );
} else {
  try {
    const existing = getApps();
    const { databaseId, ...webConfig } = FIREBASE_CONFIG_STATUS.config;
    app = existing.length > 0 ? existing[0] : initializeApp(webConfig);
    auth = getAuth(app);
    db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    firebaseInitError = `Firebase initialization failed: ${message}`;
    console.error('[MangalMart Config] Firebase initialization failed:', err);
    app = null;
    auth = null;
    db = null;
  }
}

export { app, auth, db, firebaseInitError };
