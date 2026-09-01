import { NextResponse } from "next/server";

const publicPaths = ["/instantChat", "/auth/signin", "/auth/resetinput"];
const portfolioMode =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_PORTFOLIO_MODE === "true";

export async function middleware(req) {
  if (portfolioMode) {
    return NextResponse.next();
  }

  if (publicPaths.some((path) => req.nextUrl.pathname.startsWith(path))) {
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
    "/notification/:path*",
    "/persona/:path*",
    "/api/chat/:path*",
    "/api/notification/:path*",
    "/api/search/:path*",
    "/api/spreadsheet/:path*",
  ],
};