import { cookies } from "next/headers";
import { adminAuth } from "@/app/config/firebase-admin";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;

export async function POST(req) {
  try {
    const { token } = await req.json();

    if (!token) {
      return Response.json({ error: "No token provided" }, { status: 400 });
    }

    await adminAuth.verifyIdToken(token);
    const sessionCookie = await adminAuth.createSessionCookie(token, {
      expiresIn: SESSION_MAX_AGE_MS,
    });

    const cookieStore = await cookies();
    cookieStore.set("firebase-token", sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE_SECONDS,
      path: "/",
    });

    return Response.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Token set error:", error.message);
    return Response.json({ error: "Invalid authentication token" }, { status: 401 });
  }
}