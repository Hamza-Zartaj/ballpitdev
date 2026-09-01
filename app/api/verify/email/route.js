import { readJsonBody } from "@/app/utils/apiValidation";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST = async (req) => {
  try {
    const { email } = await readJsonBody(req, { maxBytes: 4096 });
    const normalizedEmail = typeof email === "string" ? email.toLowerCase().trim() : "";

    if (!normalizedEmail) {
      return Response.json(
        { success: false, valid: false, error: "Email address is required" },
        { status: 400 },
      );
    }

    if (!emailRegex.test(normalizedEmail)) {
      return Response.json(
        { success: false, valid: false, error: "Invalid email address" },
        { status: 400 },
      );
    }

    return Response.json(
      { success: true, valid: true, email: normalizedEmail },
      { status: 200 },
    );
  } catch (error) {
    console.error("verify email failed:", error.message);
    return Response.json(
      { success: false, valid: false, error: "Failed to process email" },
      { status: error.status || 500 },
    );
  }
};
