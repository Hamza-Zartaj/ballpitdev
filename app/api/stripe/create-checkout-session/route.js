/**
 * Create Checkout Session - POST /api/stripe/create-checkout-session
 */

import { NextResponse } from "next/server";
import { stripe } from "@/app/lib/stripe";
import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const allowedPlans = new Set(["monthly", "yearly"]);

const collectionHasEmail = async (collectionName, email) => {
  const snap = await adminDb
    .collection(collectionName)
    .where("email", "==", email)
    .limit(1)
    .get();
  return !snap.empty;
};

export async function POST(req) {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const { plan } = await readJsonBody(req, { maxBytes: 4096 });

    if (!allowedPlans.has(plan)) {
      return NextResponse.json(
        { error: "plan must be monthly or yearly" },
        { status: 400 },
      );
    }

    const priceId =
      plan === "monthly"
        ? process.env.NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID
        : process.env.NEXT_PUBLIC_STRIPE_YEARLY_PRICE_ID;

    if (!priceId) {
      return NextResponse.json(
        { error: `Price ID not configured for plan: ${plan}` },
        { status: 500 },
      );
    }

    const snap = await adminDb
      .collection("users")
      .where("uid", "==", user.uid)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userData = snap.docs[0].data();
    const email = userData.email || user.email;
    let stripeCustomerId = userData.stripeCustomerId || null;
    let hadPreviousSubscription = false;

    if (!stripeCustomerId && email) {
      const existingCustomers = await stripe.customers.list({ email, limit: 1 });
      if (existingCustomers.data.length > 0) {
        stripeCustomerId = existingCustomers.data[0].id;
      }
    }

    if (stripeCustomerId) {
      const subs = await stripe.subscriptions.list({
        customer: stripeCustomerId,
        limit: 100,
        status: "all",
      });
      if (subs.data.some(({ status }) => ["active", "trialing", "past_due", "unpaid"].includes(status))) {
        return NextResponse.json(
          { error: "You already have a subscription. You can manage it under Profile > Billing." },
          { status: 409 },
        );
      }
      hadPreviousSubscription = subs.data.length > 0;
    }

    if (!hadPreviousSubscription && email) {
      hadPreviousSubscription =
        (await collectionHasEmail("deletedAccounts", email)) ||
        (await collectionHasEmail("deletedUsers", email));
    }

    let baseUrl = process.env.APP_URL || process.env.VERCEL_URL || "http://localhost:3000";
    if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
      baseUrl = `https://${baseUrl}`;
    }

    const sessionParams = {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${baseUrl}/checkout?success=true`,
      cancel_url: `${baseUrl}/checkout?canceled=true`,
      client_reference_id: user.uid,
      subscription_data: {
        metadata: { firebaseUid: user.uid },
      },
      payment_method_collection: "always",
      metadata: { firebaseUid: user.uid },
    };

    if (!hadPreviousSubscription) {
      sessionParams.subscription_data.trial_period_days = 7;
    }

    if (stripeCustomerId) {
      sessionParams.customer = stripeCustomerId;
    } else {
      sessionParams.customer_email = email || undefined;
    }

    const session = await stripe.checkout.sessions.create(sessionParams);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[Checkout Session] Error:", err.message);
    return NextResponse.json(
      { error: err.message || "Failed to create checkout session" },
      { status: 500 },
    );
  }
}