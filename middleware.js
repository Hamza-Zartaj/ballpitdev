import { NextResponse } from "next/server";

import { isDemoMode } from "./app/utils/demoMode";

export async function middleware(req) {
  if (isDemoMode) {
    return NextResponse.next();
  }

  const token = req.cookies.get("firebase-token")?.value;

  if (!token) {
    const signInUrl = new URL("/auth/signin", req.url);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  try {
    const { adminAuth } = await import("./app/config/firebase-admin");
    await adminAuth.verifySessionCookie(token, true);
    return NextResponse.next();
  } catch {
    const signInUrl = new URL("/auth/signin", req.url);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }
}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/dashboard/:path*",
    "/profile/:path*",
    "/checkout/:path*",
    "/chat/:path*",
    "/persona/:path*",
    "/api/chat/:path*",
  ],
};