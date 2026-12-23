import "server-only";

import { randomInt } from "crypto";
import { adminDb } from "../config/firebase-admin";
import { codeId, codeProblem } from "../lib/verificationCode";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const codeRef = (purpose, email) => adminDb.collection("verificationCodes").doc(codeId(purpose, email));

/** `purpose` is "signup" or "reset": a code for one is never accepted for the other. */
export async function createVerificationCode(purpose, email) {
  const ref = codeRef(purpose, email);
  const existing = (await ref.get()).data();
  if (existing && Date.now() - existing.createdAt < RESEND_COOLDOWN_MS) {
    throw new Error("Please wait before requesting another verification code");
  }

  const code = randomInt(100000, 1000000).toString();
  await ref.set({
    code,
    createdAt: Date.now(),
    expiresAt: Date.now() + CODE_TTL_MS,
    attempts: 0,
  });
  return code;
}

/** Checks a code and uses it up. With `keep`, a right code stays valid for the next step. */
export async function verifyCode(purpose, email, enteredCode, { keep = false } = {}) {
  const ref = codeRef(purpose, email);

  // In a transaction, so parallel guesses can't get past the attempt limit.
  return adminDb.runTransaction(async (transaction) => {
    const record = (await transaction.get(ref)).data();
    const error = codeProblem(record, enteredCode);
    if (error) {
      if (record) transaction.update(ref, { attempts: record.attempts + 1 });
      return { valid: false, error };
    }
    if (!keep) transaction.delete(ref);
    return { valid: true };
  });
}
