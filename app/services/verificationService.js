import "server-only";

import { randomInt } from "crypto";
import { adminDb } from "../config/firebase-admin";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

function sanitizeEmailForFirebase(email) {
  return email.toLowerCase().trim().replace(/[.@#$\[\]/]/g, "_");
}

function codeRef(email) {
  return adminDb.collection("verificationCodes").doc(sanitizeEmailForFirebase(email));
}

export function normalizePhoneNumber(phoneNumber = "") {
  return String(phoneNumber).replace(/\D/g, "");
}

export function generateVerificationCode() {
  return randomInt(100000, 1000000).toString();
}

export async function storeVerificationCode(email, code) {
  if (!email || !code) {
    throw new Error("Email and code are required");
  }

  const ref = codeRef(email);
  const existingSnapshot = await ref.get();

  if (existingSnapshot.exists) {
    const existing = existingSnapshot.data();
    if (existing?.createdAt && Date.now() - existing.createdAt < RESEND_COOLDOWN_MS) {
      throw new Error("Please wait before requesting another verification code");
    }
  }

  await ref.set({
    code,
    createdAt: Date.now(),
    expiresAt: Date.now() + CODE_TTL_MS,
    attempts: 0,
  });
}

export async function verifyCode(email, enteredCode) {
  if (!email || !enteredCode) {
    return { valid: false, error: "Email and code are required" };
  }

  const ref = codeRef(email);
  const snapshot = await ref.get();

  if (!snapshot.exists) {
    return { valid: false, error: "No verification code sent to this email address" };
  }

  const data = snapshot.data();

  if (Date.now() > data.expiresAt) {
    await ref.delete();
    return { valid: false, error: "Verification code has expired. Please request a new one." };
  }

  if ((data.attempts || 0) >= MAX_FAILED_ATTEMPTS) {
    await ref.delete();
    return { valid: false, error: "Too many incorrect attempts. Please request a new code." };
  }

  if (data.code !== String(enteredCode)) {
    await ref.update({ attempts: (data.attempts || 0) + 1 });
    return { valid: false, error: "Incorrect verification code" };
  }

  await ref.delete();
  return { valid: true };
}

export async function clearVerificationCode(email) {
  if (!email) {
    throw new Error("Email is required");
  }

  await codeRef(email).delete();
}
