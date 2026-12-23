/**
 * Delete Account - POST /api/stripe/delete-account
 */

import { NextResponse } from "next/server";
import { stripe } from "@/app/lib/stripe";
import { adminDb } from "@/app/config/firebase-admin";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

export async function POST(req) {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const snap = await adminDb
      .collection("users")
      .where("uid", "==", user.uid)
      .limit(1)
      .get();

    if (!snap.empty) {
      const userData = snap.docs[0].data();

      // First, and without a catch: nobody may lose their account and still be charged.
      if (userData.stripeCustomerId) {
        const subscriptions = await stripe.subscriptions.list({
          customer: userData.stripeCustomerId,
          limit: 100,
        });
        for (const { id, status } of subscriptions.data) {
          if (status !== "incomplete_expired") await stripe.subscriptions.cancel(id);
        }
      }

      await adminDb.collection("deletedAccounts").doc(user.uid).set({
        originalUid: user.uid,
        email: userData.email || null,
        stripeCustomerId: userData.stripeCustomerId || null,
        hadTrial: ["trialing", "active", "canceled", "past_due"].includes(
          userData.subscriptionStatus,
        ),
        deletedAt: new Date(),
        reason: "user_requested",
      });
    }

    const { default: userController } = await import("@/app/controllers/userController");
    await userController.deleteUser(user.uid);
    return NextResponse.json({ message: "Account deleted" });
  } catch (err) {
    console.error("[Delete Account] Error:", err.message);
    return NextResponse.json(
      { error: "Your account could not be deleted. Please try again." },
      { status: 500 },
    );
  }
}
