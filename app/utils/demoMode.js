// Set at build time in next.config.js. The key checks run on the server too, so a deployment
// with real Firebase credentials can never open up, even if the flag is left on.
export const isDemoMode =
  process.env.DEMO_MODE === "true" &&
  !process.env.FIREBASE_ADMIN_SDK_KEY &&
  !process.env.FIREBASE_ADMIN_PRIVATE_KEY;
