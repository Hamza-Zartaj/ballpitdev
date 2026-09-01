import {
  generateVerificationCode,
  storeVerificationCode,
} from "@/app/services/verificationService";
import { sendPasswordResetCode as sendPasswordResetEmail } from "@/app/services/emailService";
import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email } = await readJsonBody(req, { maxBytes: 4096 });

    if (!email || typeof email !== "string") {
      return Response.json({ success: false, error: "Email is required" }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return Response.json(
        { success: false, error: "Invalid email format. Please enter a valid email address." },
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

    const code = generateVerificationCode();
    await storeVerificationCode(`reset_${normalizedEmail}`, code);

    const emailResult = await sendPasswordResetEmail(normalizedEmail, code);
    if (!emailResult.success) {
      throw new Error(emailResult.error || "Email provider rejected the message");
    }

    return Response.json(
      { success: true, message: "Password reset code sent to your email address" },
      { status: 200 },
    );
  } catch (error) {
    console.error("send-password-reset-code failed:", error.message);
    const isCooldown = error.message?.includes("wait before requesting");
    return Response.json(
      {
        success: false,
        error: isCooldown
          ? "Please wait before requesting another password reset code"
          : "Failed to send password reset email. Please try again.",
      },
      { status: isCooldown ? 429 : error.status || 500 },
    );
  }
}
