/**
 * Sync Subscription - POST /api/stripe/sync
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

    if (snap.empty) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userDoc = snap.docs[0];
    const userData = userDoc.data();
    let stripeCustomerId = userData.stripeCustomerId;

    if (!stripeCustomerId && userData.email) {
      const customers = await stripe.customers.list({
        email: userData.email,
        limit: 1,
      });
      if (customers.data.length > 0) {
        stripeCustomerId = customers.data[0].id;
      }
    }

    if (!stripeCustomerId) {
      return NextResponse.json(
        { error: "No Stripe customer found for this user" },
        { status: 404 },
      );
    }

    const subscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: "all",
      limit: 10,
    });

    const priorityOrder = ["active", "trialing", "past_due", "incomplete", "canceled"];
    const sorted = subscriptions.data.sort(
      (a, b) => priorityOrder.indexOf(a.status) - priorityOrder.indexOf(b.status),
    );

    const subscription = sorted[0];

    if (!subscription) {
      await userDoc.ref.update({
        stripeCustomerId,
        subscriptionStatus: "none",
        subscriptionId: null,
        priceId: null,
        subscriptionEndDate: null,
        hasSubscription: false,
        updatedAt: new Date(),
      });

      return NextResponse.json({
        synced: true,
        stripeCustomerId,
        subscriptionStatus: "none",
        message: "Customer found but no subscriptions exist",
      });
    }

    const statusMap = {
      trialing: "trialing",
      active: "active",
      past_due: "past_due",
      canceled: "canceled",
      unpaid: "past_due",
      incomplete: "past_due",
      incomplete_expired: "canceled",
      paused: "canceled",
    };

    const mappedStatus = statusMap[subscription.status] || "none";
    const isActiveOrTrialing = mappedStatus === "active" || mappedStatus === "trialing";
    const priceId = subscription.items?.data?.[0]?.price?.id || null;

    await userDoc.ref.update({
      stripeCustomerId,
      subscriptionStatus: mappedStatus,
      subscriptionId: subscription.id,
      priceId,
      subscriptionEndDate: subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000)
        : null,
      hasSubscription: isActiveOrTrialing,
      updatedAt: new Date(),
    });

    return NextResponse.json({
      synced: true,
      stripeCustomerId,
      subscriptionStatus: mappedStatus,
      subscriptionId: subscription.id,
      priceId,
      currentPeriodEnd: subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000).toISOString()
        : null,
    });
  } catch (err) {
    console.error("[Stripe Sync] Error:", err.message);
    return NextResponse.json(
      { error: err.message || "Failed to sync subscription" },
      { status: 500 },
    );
  }
}