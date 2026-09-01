import {
  generateVerificationCode,
  storeVerificationCode,
} from "@/app/services/verificationService";
import { sendVerificationCode as sendVerificationEmail } from "@/app/services/emailService";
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

    const usersSnap = await adminDb
      .collection("users")
      .where("email", "==", normalizedEmail)
      .limit(1)
      .get();

    if (!usersSnap.empty) {
      return Response.json(
        {
          success: false,
          error: "This email is already registered. Please use a different email or sign in to your account.",
          code: "email-already-in-use",
        },
        { status: 400 },
      );
    }

    const code = generateVerificationCode();
    await storeVerificationCode(normalizedEmail, code);

    const emailResult = await sendVerificationEmail(normalizedEmail, code);
    if (!emailResult.success) {
      throw new Error(emailResult.error || "Email provider rejected the message");
    }

    return Response.json(
      { success: true, message: "Verification code sent to your email address" },
      { status: 200 },
    );
  } catch (error) {
    console.error("send-verification-code failed:", error.message);
    const isCooldown = error.message?.includes("wait before requesting");
    return Response.json(
      {
        success: false,
        error: isCooldown
          ? "Please wait before requesting another verification code"
          : "Failed to send verification email. Please try again.",
      },
      { status: isCooldown ? 429 : error.status || 500 },
    );
  }
}
