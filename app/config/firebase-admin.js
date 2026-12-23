/**
 * Firebase Admin SDK - backend-only Firebase access.
 *
 * Initialization is lazy so local builds can compile without production secrets.
 * Runtime server operations still fail fast if credentials are missing.
 */

import "server-only";

import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";

let adminAppInstance;
let adminDbInstance;
let adminAuthInstance;

function readServiceAccount() {
  if (process.env.FIREBASE_ADMIN_SDK_KEY) {
    const parsed = JSON.parse(process.env.FIREBASE_ADMIN_SDK_KEY);
    return {
      projectId: parsed.projectId || parsed.project_id,
      clientEmail: parsed.clientEmail || parsed.client_email,
      privateKey: (parsed.privateKey || parsed.private_key)?.replace(/\\n/g, "\n"),
    };
  }

  return {
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  };
}

function getAdminApp() {
  if (adminAppInstance) return adminAppInstance;

  if (admin.apps.length) {
    adminAppInstance = admin.app();
    return adminAppInstance;
  }

  const serviceAccount = readServiceAccount();
  if (!serviceAccount.projectId || !serviceAccount.clientEmail || !serviceAccount.privateKey) {
    throw new Error(
      `Missing required Firebase Admin credentials. Have: projectId=${!!serviceAccount.projectId}, clientEmail=${!!serviceAccount.clientEmail}, privateKey=${!!serviceAccount.privateKey}`,
    );
  }

  const options = {
    credential: admin.credential.cert(serviceAccount),
  };

  const databaseURL =
    process.env.FIREBASE_ADMIN_DATABASE_URL ||
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ||
    process.env.FIREBASE_DATABASE_URL;

  if (databaseURL) {
    options.databaseURL = databaseURL;
  }

  adminAppInstance = admin.initializeApp(options);
  return adminAppInstance;
}

export function getAdminDb() {
  if (!adminDbInstance) {
    adminDbInstance = getFirestore(getAdminApp(), "ballpitt");
  }
  return adminDbInstance;
}

export function getAdminAuth() {
  if (!adminAuthInstance) {
    adminAuthInstance = admin.auth(getAdminApp());
  }
  return adminAuthInstance;
}

function lazyProxy(factory) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const value = factory()[prop];
        return typeof value === "function" ? value.bind(factory()) : value;
      },
    },
  );
}

export const adminDb = lazyProxy(getAdminDb);
export const adminAuth = lazyProxy(getAdminAuth);
export const adminRtdb = lazyProxy(() => admin.database(getAdminApp()));
