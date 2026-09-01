import { adminAuth } from "@/app/config/firebase-admin";
import { readJsonBody, toSafeText } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  let createdUserId = null;

  try {
    const body = await readJsonBody(req, { maxBytes: 16 * 1024 });
    const { email, password, businessName, businessUrl, qualificationCriteria } = body;

    if (!email || !password) {
      return Response.json(
        { message: "Email and password are required" },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return Response.json(
        { message: "Invalid email address", code: "auth/invalid-email" },
        { status: 400 },
      );
    }

    const userRecord = await adminAuth.createUser({
      email: normalizedEmail,
      password: String(password),
      emailVerified: false,
    });
    createdUserId = userRecord.uid;

    try {
      const { default: userController } = await import("@/app/controllers/userController");
      await userController.createUser(
        {
          name: toSafeText(businessName || "User", 120),
          email: normalizedEmail,
          businessUrl: toSafeText(businessUrl || "", 500),
          qualificationCriteria: toSafeText(qualificationCriteria || "", 2000),
          notificationstate: true,
          emailVerified: false,
        },
        userRecord.uid,
      );
    } catch (createErr) {
      await adminAuth.deleteUser(userRecord.uid).catch(() => null);
      throw createErr;
    }

    return Response.json(
      { message: "User created successfully", userId: userRecord.uid },
      { status: 200 },
    );
  } catch (error) {
    console.error("signup failed:", error.code || error.message);

    let errorMessage = "Failed to create account";
    const errorCode = error.code || "unknown-error";

    if (error.code === "auth/email-already-exists") {
      errorMessage = "This email is already registered. Please use a different email.";
    } else if (error.code === "auth/invalid-email") {
      errorMessage = "Invalid email address. Please enter a valid email.";
    } else if (error.code === "auth/invalid-password" || error.code === "auth/weak-password") {
      errorMessage = "Password must be at least 6 characters long.";
    }

    return Response.json(
      { message: errorMessage, code: errorCode, createdUserId },
      { status: error.status || 400 },
    );
  }
}
