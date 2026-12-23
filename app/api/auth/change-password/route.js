// app/api/auth/change-password/route.js
import { adminAuth } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

export const POST = async (req) => {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const { newPassword } = await readJsonBody(req, { maxBytes: 4096 });

    if (typeof newPassword !== "string" || !newPassword) {
      return Response.json({ error: "New password is required" }, { status: 400 });
    }

    if (newPassword.length < 8) {
      return Response.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }

    await adminAuth.updateUser(user.uid, { password: newPassword });

    return Response.json({ message: "Password changed successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error changing password:", error.message);

    let message = "Failed to change password";
    if (error.code === "auth/user-not-found") {
      message = "User not found";
    } else if (error.code === "auth/weak-password") {
      message = "Password is too weak";
    } else if (error.code === "auth/invalid-password") {
      message = "Invalid password format";
    }

    return Response.json({ error: message }, { status: 400 });
  }
};