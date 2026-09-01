import { verifyCode } from "@/app/services/verificationService";
import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email, code, userId } = await readJsonBody(req, { maxBytes: 4096 });

    if (!email || !code) {
      return Response.json(
        { valid: false, error: "Email and code are required" },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!emailRegex.test(normalizedEmail)) {
      return Response.json(
        { valid: false, error: "Invalid email address" },
        { status: 400 },
      );
    }

    const result = await verifyCode(normalizedEmail, String(code));
    if (!result.valid) {
      return Response.json({ valid: false, error: result.error }, { status: 400 });
    }

    if (userId) {
      const usersSnapshot = await adminDb
        .collection("users")
        .where("uid", "==", String(userId))
        .where("email", "==", normalizedEmail)
        .limit(1)
        .get();

      if (!usersSnapshot.empty) {
        await usersSnapshot.docs[0].ref.update({
          emailVerified: true,
          emailVerificationDate: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    return Response.json(
      { valid: true, message: "Email verified successfully" },
      { status: 200 },
    );
  } catch (error) {
    console.error("verify-code failed:", error.message);
    return Response.json(
      { valid: false, error: "An unexpected error occurred" },
      { status: error.status || 500 },
    );
  }
}
