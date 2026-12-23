import { verifyCode } from "@/app/services/verificationService";
import { readJsonBody } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email, code } = await readJsonBody(req, { maxBytes: 4096 });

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

    // Signup checks the same code again, so a verified address can't be claimed without it.
    const result = await verifyCode("signup", normalizedEmail, String(code), { keep: true });
    if (!result.valid) {
      return Response.json({ valid: false, error: result.error }, { status: 400 });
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
