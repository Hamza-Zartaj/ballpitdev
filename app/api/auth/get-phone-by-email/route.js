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
      return Response.json({ success: false, error: "Invalid email address" }, { status: 400 });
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

    const phoneNumber = usersSnapshot.docs[0].data().phoneNumber;
    if (!phoneNumber) {
      return Response.json(
        { success: false, error: "No phone number associated with this account" },
        { status: 404 },
      );
    }

    const cleanPhone = String(phoneNumber).replace(/\D/g, "");
    const maskedPhone = cleanPhone.length >= 4 ? `***-***-${cleanPhone.slice(-4)}` : "***";

    return Response.json({ success: true, maskedPhone }, { status: 200 });
  } catch (error) {
    console.error("get-phone-by-email failed:", error.message);
    return Response.json(
      { success: false, error: "Error looking up account. Please try again." },
      { status: error.status || 500 },
    );
  }
}
