import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const readPublicEnv = (publicName, legacyName) =>
  process.env[publicName] || process.env[legacyName];

const firebaseConfig = {
  apiKey: readPublicEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "FIREBASE_API_KEY"),
  authDomain: readPublicEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "FIREBASE_AUTH_DOMAIN"),
  databaseURL: readPublicEnv("NEXT_PUBLIC_FIREBASE_DATABASE_URL", "FIREBASE_DATABASE_URL"),
  projectId: readPublicEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "FIREBASE_PROJECT_ID"),
  storageBucket: readPublicEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "FIREBASE_STORAGE_BUCKET"),
  messagingSenderId: readPublicEnv("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", "FIREBASE_MESSAGING_SENDER_ID"),
  appId: readPublicEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "FIREBASE_APP_ID"),
  measurementId: readPublicEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "FIREBASE_MEASUREMENT_ID"),
};

const getFirebaseApp = () =>
  !getApps().length ? initializeApp(firebaseConfig) : getApp();

let _auth = null;
export const getAuthInstance = async () => {
  if (!_auth) {
    _auth = getAuth(getFirebaseApp());
  }
  return _auth;
};

let _firestore = null;
export const getFirestoreInstance = async () => {
  if (!_firestore) {
    _firestore = getFirestore(getFirebaseApp(), "ballpitt");
  }
  return _firestore;
};

let _database = null;
export const getDatabaseInstance = async () => {
  if (!_database) {
    _database = getDatabase(getFirebaseApp());
  }
  return _database;
};

let _storage = null;
export const getStorageInstance = async () => {
  if (!_storage) {
    _storage = getStorage(getFirebaseApp());
  }
  return _storage;
};

const app = getFirebaseApp();
export const auth = getAuth(app);
export const firestore = getFirestore(app, "ballpitt");
export const database = getDatabase(app);
export const storage = getStorage(app);