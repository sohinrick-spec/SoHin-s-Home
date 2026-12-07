'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// Reads NEXT_PUBLIC_FIREBASE_* env vars, falling back to the existing public web config
// from Home App.html so live `home-app-data` Firestore & Storage work out of the box.
const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyDQ6lycJWKBnINu1Qbu8kTT_PGYP2rPzrs',
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'home-app-data.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    'home-app-data',
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'home-app-data.firebasestorage.app',
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    '116703485136',
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    '1:116703485136:web:2a21ea6ac010ae685152d5',
};

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

export function getFirebaseServices(): {
  app: FirebaseApp | null;
  db: Firestore | null;
  storage: FirebaseStorage | null;
} {
  if (typeof window === 'undefined') {
    return { app: null, db: null, storage: null };
  }
  try {
    if (!appInstance) {
      appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    }
    if (!dbInstance) {
      dbInstance = getFirestore(appInstance);
    }
    if (!storageInstance) {
      storageInstance = getStorage(appInstance);
    }
    return { app: appInstance, db: dbInstance, storage: storageInstance };
  } catch (err) {
    console.warn('Firebase initialization error:', err);
    return { app: null, db: null, storage: null };
  }
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
