/**
 * ============================================================================
 * Stripe Webhook Handler — POST /api/stripe/webhook
 * ============================================================================
 *
 * Listens for Stripe events and syncs subscription state → Firestore.
 * Firestore is the source of truth for the app; we never query Stripe
 * at runtime to check subscription status.
 *
 * Events handled:
 *   - checkout.session.completed        ← links Stripe customer to Firebase user
 *   - customer.subscription.created
 *   - customer.subscription.updated
 *   - customer.subscription.deleted
 *
 * A renewal or a failed payment changes the subscription, so it arrives as
 * customer.subscription.updated and needs no invoice events.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { stripe } from "@/app/lib/stripe";
import { handleOnce } from "@/app/lib/stripeEvents";
import { isOutdated, subscriptionFields } from "@/app/lib/subscription";
import { adminDb } from "@/app/config/firebase-admin";

// ── Disable Next.js body parsing so we can verify the raw Stripe signature ──
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Next.js App Router needs this to receive the raw body
export async function POST(req) {
  const sig = req.headers.get("stripe-signature");
  const body = await req.text(); // raw body for signature verification

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("[Stripe Webhook] Signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await handleOnce(adminDb, event.id, () => dispatch(event));
  } catch (err) {
    console.error(`[Stripe Webhook] Error handling ${event.type}:`, err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function dispatch(event) {
  switch (event.type) {
    case "checkout.session.completed":
      return handleCheckoutCompleted(event.data.object);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return handleSubscriptionChange(event.data.object);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find the Firestore user doc by stripeCustomerId, uid, or email.
 */
async function findUserDoc(stripeCustomerId, metadata = {}) {
  // 1. Try by stripeCustomerId already stored in Firestore
  if (stripeCustomerId) {
    let snap = await adminDb
      .collection("users")
      .where("stripeCustomerId", "==", stripeCustomerId)
      .limit(1)
      .get();
    if (!snap.empty) {
      
      return snap.docs[0];
    }
  }

  // 2. Try by uid from metadata (set via client_reference_id on Checkout Sessions)
  const uid = metadata?.firebaseUid || metadata?.uid;
  if (uid) {
    const snap = await adminDb
      .collection("users")
      .where("uid", "==", uid)
      .limit(1)
      .get();
    if (!snap.empty) {
      
      return snap.docs[0];
    }
  }

  // 3. Try matching by Stripe customer email → Firestore user email
  if (stripeCustomerId) {
    try {
      const customer = await stripe.customers.retrieve(stripeCustomerId);
      if (customer?.email) {
        const snap = await adminDb
          .collection("users")
          .where("email", "==", customer.email)
          .limit(1)
          .get();
        if (!snap.empty) {
          
          return snap.docs[0];
        }
      }
    } catch (e) {
      console.warn("[Stripe Webhook] Could not retrieve customer:", e.message);
    }
  }

  console.warn(`[Stripe Webhook] No user found for customer=${stripeCustomerId}, metadata=`, metadata);
  return null;
}

/**
 * Copies a subscription to the user. It is read from Stripe again because events can arrive out of
 * order; if that fails, the error makes Stripe send the event again later.
 */
async function saveSubscription(userDoc, subscriptionId) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const fields = subscriptionFields(subscription);
  if (isOutdated(userDoc.data(), fields)) return;

  await userDoc.ref.update({
    ...fields,
    stripeCustomerId: subscription.customer,
    updatedAt: new Date(),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Event handlers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * checkout.session.completed — fires when the Stripe Checkout page is done.
 * This is where we link the Stripe customerId → Firestore user for the first time,
 * using the client_reference_id we passed when creating the session.
 */
async function handleCheckoutCompleted(session) {
  

  const uid = session.client_reference_id; // Firebase UID we set
  const customerId = session.customer;

  if (!uid && !customerId) {
    console.warn("[Stripe Webhook] checkout.session.completed: no uid or customer");
    return;
  }

  // Find user — first by uid from client_reference_id, then by email
  let userDoc = null;

  if (uid) {
    const snap = await adminDb
      .collection("users")
      .where("uid", "==", uid)
      .limit(1)
      .get();
    if (!snap.empty) userDoc = snap.docs[0];
  }

  // Fallback: match by email
  if (!userDoc && session.customer_details?.email) {
    const snap = await adminDb
      .collection("users")
      .where("email", "==", session.customer_details.email)
      .limit(1)
      .get();
    if (!snap.empty) userDoc = snap.docs[0];
  }

  if (!userDoc) {
    console.error(
      `[Stripe Webhook] checkout.session.completed: cannot find Firestore user. uid=${uid}, email=${session.customer_details?.email}`
    );
    return;
  }

  if (session.subscription) await saveSubscription(userDoc, session.subscription);
}

async function handleSubscriptionChange(subscription) {
  const customerId = subscription.customer;
  const userDoc = await findUserDoc(customerId, subscription.metadata);

  if (!userDoc) {
    console.warn(
      `[Stripe Webhook] No Firestore user found for customer ${customerId}`
    );
    return;
  }

  await saveSubscription(userDoc, subscription.id);
}
