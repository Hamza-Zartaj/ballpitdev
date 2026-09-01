import { readJsonBody } from "@/app/utils/apiValidation";
import { normalizePhoneNumber } from "@/app/services/verificationService";

export const POST = async (req) => {
  try {
    const { phoneNumber, countryCode } = await readJsonBody(req, { maxBytes: 4096 });
    const normalizedPhone = normalizePhoneNumber(phoneNumber);

    if (!normalizedPhone) {
      return Response.json(
        { success: false, valid: false, error: "Phone number is required" },
        { status: 400 },
      );
    }

    if (normalizedPhone.length < 7 || normalizedPhone.length > 15) {
      return Response.json(
        { success: false, valid: false, error: "Invalid phone number" },
        { status: 400 },
      );
    }

    return Response.json(
      {
        success: true,
        valid: true,
        phoneNumber: normalizedPhone,
        countryCode: typeof countryCode === "string" ? countryCode.slice(0, 8) : "US",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("verify phone failed:", error.message);
    return Response.json(
      { success: false, valid: false, error: "Failed to process phone number" },
      { status: error.status || 500 },
    );
  }
};
