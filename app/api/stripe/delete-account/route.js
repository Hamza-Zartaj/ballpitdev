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

    let userData = null;
    if (!snap.empty) {
      userData = snap.docs[0].data();

      try {
        await adminDb.collection("deletedAccounts").add({
          originalUid: user.uid,
          uid: user.uid,
          email: userData.email || null,
          name: userData.name || null,
          stripeCustomerId: userData.stripeCustomerId || null,
          subscriptionId: userData.subscriptionId || null,
          subscriptionStatus: userData.subscriptionStatus || null,
          priceId: userData.priceId || null,
          hadTrial: ["trialing", "active", "canceled", "past_due"].includes(
            userData.subscriptionStatus,
          ),
          deletedAt: new Date(),
          reason: "user_requested",
        });
      } catch (archiveErr) {
        console.warn("[Delete Account] Failed to archive user:", archiveErr.message);
      }

      if (userData.subscriptionId) {
        try {
          await stripe.subscriptions.cancel(userData.subscriptionId);
        } catch (stripeErr) {
          if (stripeErr.code !== "resource_missing") {
            console.warn("[Delete Account] Stripe cancel warning:", stripeErr.message);
          }
        }
      }
    }

    const { default: userController } = await import("@/app/controllers/userController");
    const result = await userController.deleteUser(user.uid);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[Delete Account] Error:", err.message);
    return NextResponse.json(
      { error: err.message || "Failed to delete account" },
      { status: 500 },
    );
  }
}
