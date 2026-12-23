"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "../contexts/AuthProvider";
import { useSubscription } from "../hooks/useSubscription";
import { isDemoMode } from "../utils/demoMode";
import Button from "../components/Button";

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$99",
    period: "/mo",
    badge: null,
    features: [
      "Unlimited conversations",
      "AI replies in your chosen tone",
      "Transcripts sent to your email",
      "Google Sheets export",
      "7-day free trial",
    ],
  },
  {
    id: "yearly",
    name: "Yearly",
    price: "$712.80",
    period: "/yr",
    badge: "Save 40% ($475/yr)",
    savingsPerMonth: "$59.40/mo",
    features: [
      "Everything in Monthly",
      "Billed once a year",
      "7-day free trial",
    ],
  },
];

export default function CheckoutPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { isActive, status, loading } = useSubscription();
  const [selected, setSelected] = useState("yearly");
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState(null);

  const success = searchParams.get("success");
  const canceled = searchParams.get("canceled");

  // ── Success state: user just came back from Stripe ──────────────────────
  if (success === "true") {
    return (
      <div className="min-h-dvh flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 relative">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
              className="w-14 h-14 bg-green-500 rounded-full flex items-center justify-center"
            >
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </motion.div>
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">You&apos;re all set!</h2>
          <p className="text-gray-600 mb-6">
            {isDemoMode ? "Demo mode: nothing was charged." : "Your trial is active. You have full access for 7 days."}
          </p>
          <button
            onClick={() => router.push("/dashboard")}
            className="bg-Primary-500 text-white px-6 py-3 rounded-full hover:opacity-90"
          >
            Go to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  // ── Already subscribed ──────────────────────────────────────────────────
  if (!loading && isActive && !isDemoMode) {
    return (
      <div className="min-h-dvh flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">You&apos;re already subscribed!</h2>
          <p className="text-gray-600 mb-6">
            Status: <span className="capitalize text-green-700">{status}</span>
          </p>
          <button
            onClick={() => router.push("/profile/billing")}
            className="bg-Primary-500 text-white px-6 py-3 rounded-full hover:opacity-90"
          >
            Manage Billing
          </button>
        </motion.div>
      </div>
    );
  }

  const handleSubscribe = async () => {
    if (!user?.uid) {
      router.push(`/auth/signin?callbackUrl=${encodeURIComponent("/checkout")}`);
      return;
    }

    if (isDemoMode) {
      router.push("/checkout?success=true");
      return;
    }

    setIsRedirecting(true);
    setError(null);

    try {
      const res = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email,
          plan: selected,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to create checkout session");
      }

      // Redirect to Stripe-hosted checkout
      window.location.href = data.url;
    } catch (err) {
      console.error("Checkout error:", err);
      setError(err.message);
      setIsRedirecting(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center px-4 sm:px-6 py-8">
      <div className="w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-cabinet text-gray-900 mb-2">Choose your plan</h1>
          <p className="text-gray-600">Start with a 7-day free trial. Cancel anytime.</p>
        </div>

        {canceled === "true" && (
          <p role="status" className="bg-yellow-50 border border-yellow-200 text-yellow-900 px-4 py-3 rounded-lg mb-6 text-sm text-center">
            Checkout was canceled. You can try again whenever you&apos;re ready.
          </p>
        )}
        {error && (
          <p role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm text-center">
            {error}
          </p>
        )}

        <div role="radiogroup" aria-label="Plan" className="grid gap-4 mb-6">
          {PLANS.map((plan) => {
            const isSelected = selected === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelected(plan.id)}
                className={`text-left p-5 rounded-2xl border-2 transition-colors ${
                  isSelected ? "border-Primary-500 bg-Primary-800/50" : "border-gray-200 hover:border-gray-400"
                }`}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-lg font-bold text-gray-900">{plan.name}</span>
                  {plan.badge && <span className="text-xs text-white bg-Primary-500 rounded-full px-3 py-1">{plan.badge}</span>}
                </span>
                <span className="flex items-baseline gap-1 mt-1">
                  <span className="text-3xl font-bold text-gray-900">{plan.price}</span>
                  <span className="text-sm text-gray-600">{plan.period}</span>
                  {plan.savingsPerMonth && <span className="text-sm text-gray-600 ml-2">({plan.savingsPerMonth})</span>}
                </span>
                <span className="block mt-4 space-y-2">
                  {plan.features.map((feature) => (
                    <span key={feature} className="flex items-center text-gray-700 text-sm">
                      <svg className="w-4 h-4 mr-2 text-green-700 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      {feature}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <Button full large onClick={handleSubscribe} isLoading={isRedirecting}>
          {isRedirecting ? "Redirecting to Stripe…" : "Start free trial"}
        </Button>
        <p className="text-center text-gray-600 text-sm mt-4">
          {isDemoMode
            ? "Demo mode: no card is asked for and nothing is charged."
            : `Then ${selected === "monthly" ? "$99/mo" : "$712.80/yr"}. Card required for the trial.`}
        </p>
        <button type="button" onClick={() => router.push("/dashboard")} className="w-full text-center text-gray-600 hover:text-gray-900 text-sm mt-2 py-3">
          Skip for now
        </button>
      </div>
    </div>
  );
}
