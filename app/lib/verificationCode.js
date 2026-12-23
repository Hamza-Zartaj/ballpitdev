const MAX_FAILED_ATTEMPTS = 5;

/**
 * One record per purpose and exact address. The purpose comes first and the address is encoded, so
 * "a.b@x.com" and "a_b@x.com", or a signup and a password reset, can never share a code.
 */
export const codeId = (purpose, email) => `${purpose}-${encodeURIComponent(email.toLowerCase().trim())}`;

/** Returns why the entered code is refused, or null when it is right. */
export const codeProblem = (record, enteredCode, now = Date.now()) => {
  if (!record) return "No verification code sent to this email address";
  if (now > record.expiresAt) return "Verification code has expired. Please request a new one.";
  if (record.attempts >= MAX_FAILED_ATTEMPTS) return "Too many incorrect attempts. Please request a new code.";
  if (record.code !== String(enteredCode)) return "Incorrect verification code";
  return null;
};
