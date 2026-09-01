import "server-only";

import { cookies } from "next/headers";
import { adminAuth } from "@/app/config/firebase-admin";

export async function getRequestToken(req) {
  const authorization = req.headers.get("authorization") || "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    return { token: authorization.slice(7).trim(), source: "authorization" };
  }

  const cookieStore = await cookies();
  const cookie = cookieStore.get("firebase-token")?.value || null;
  return { token: cookie, source: "cookie" };
}

export async function getAuthenticatedUser(req) {
  const { token, source } = await getRequestToken(req);
  if (!token) return null;

  try {
    if (source === "authorization") {
      return await adminAuth.verifyIdToken(token, true);
    }

    return await adminAuth.verifySessionCookie(token, true);
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(req) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      user: null,
      response: Response.json(
        { error: "Authentication required" },
        { status: 401 },
      ),
    };
  }

  return { user, response: null };
}

export function isPortfolioMode() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_PORTFOLIO_MODE === "true"
  );
}