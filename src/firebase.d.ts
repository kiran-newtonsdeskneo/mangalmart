import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

export declare const app: FirebaseApp | null;
export declare const auth: Auth | null;
export declare const db: Firestore | null;
export declare const firebaseInitError: string | null;
