import { cookies } from "next/headers";
import { adminAuth, adminDb } from "@/app/config/firebase-admin";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get("firebase-token");

    if (!tokenCookie) {
      return Response.json({ user: null }, { status: 200 });
    }

    const decodedToken = await adminAuth.verifySessionCookie(tokenCookie.value, true);

    const userQuery = await adminDb
      .collection("users")
      .where("uid", "==", decodedToken.uid)
      .limit(1)
      .get();

    const userData = userQuery.empty ? null : userQuery.docs[0].data();

    return Response.json(
      {
        user: {
          id: decodedToken.uid,
          email: decodedToken.email,
          name: userData?.name || decodedToken.name || decodedToken.email,
          image: userData?.profilePicture || decodedToken.picture || null,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Session verification error:", error.message);
    return Response.json({ user: null }, { status: 200 });
  }
}