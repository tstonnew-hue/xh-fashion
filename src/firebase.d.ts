import type { FirebaseApp } from 'firebase/app';
import type { Auth, GoogleAuthProvider } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import type { Analytics } from 'firebase/analytics';

export const app: FirebaseApp;
export const auth: Auth;
export const db: Firestore;
export const storage: FirebaseStorage;
export const analytics: Analytics | null;
export const googleProvider: GoogleAuthProvider;
