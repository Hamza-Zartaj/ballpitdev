import { verifyCode } from "@/app/services/verificationService";
import { adminAuth, adminDb } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email, verificationCode, newPassword } = await readJsonBody(req, {
      maxBytes: 8192,
    });

    if (!email || !verificationCode || !newPassword) {
      return Response.json(
        {
          success: false,
          error: "Email, verification code, and new password are required",
        },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return Response.json(
        { success: false, error: "Invalid email address" },
        { status: 400 },
      );
    }

    if (String(newPassword).length < 8) {
      return Response.json(
        { success: false, error: "Password must be at least 8 characters long" },
        { status: 400 },
      );
    }

    const codeVerification = await verifyCode(
      "reset",
      normalizedEmail,
      String(verificationCode),
    );

    if (!codeVerification.valid) {
      return Response.json(
        {
          success: false,
          error: codeVerification.error || "Invalid or expired verification code",
        },
        { status: 400 },
      );
    }

    const usersSnapshot = await adminDb
      .collection("users")
      .where("email", "==", normalizedEmail)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      return Response.json(
        { success: false, error: "No account found with this email address" },
        { status: 404 },
      );
    }

    const userData = usersSnapshot.docs[0].data();
    const userId = userData.uid || usersSnapshot.docs[0].id;

    await adminAuth.updateUser(userId, { password: String(newPassword) });

    return Response.json(
      {
        success: true,
        message: "Password reset successfully. You can now sign in with your new password.",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("reset-password failed:", error.code || error.message);

    if (error.code === "auth/user-not-found") {
      return Response.json(
        { success: false, error: "User account not found" },
        { status: 404 },
      );
    }

    if (error.code === "auth/weak-password" || error.code === "auth/invalid-password") {
      return Response.json(
        { success: false, error: "Password is too weak. Please choose a stronger password." },
        { status: 400 },
      );
    }

    return Response.json(
      { success: false, error: "Failed to reset password. Please try again." },
      { status: error.status || 500 },
    );
  }
}
