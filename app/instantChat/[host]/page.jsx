"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Spinner } from "@/app/components/Spinner";
import { isDemoMode } from "@/app/utils/demoMode";

export default function InstantChatEntry() {
  const { host } = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [noSubscription, setNoSubscription] = useState(false);
  const hasRun = useRef(false);

  useEffect(() => {
    if (!host || hasRun.current || host.startsWith("guest-")) return;

    hasRun.current = true;

    if (isDemoMode) {
      router.replace(`/instantChat/${host}/guest-demo`);
      return;
    }

    const setupDemo = async () => {
      try {
        const response = await fetch("/api/demo/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ creatorId: host }),
        });

        if (response.status === 402) {
          setNoSubscription(true);
          setLoading(false);
          return;
        }

        if (!response.ok) {
          throw new Error("Could not create demo chat");
        }

        const { id } = await response.json();
        router.replace(`/instantChat/${host}/${id}`);
      } catch (err) {
        console.error("Error setting up demo chat:", err);
        setLoading(false);
      }
    };

    setupDemo();
  }, [host, router]);

  if (noSubscription) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-5">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-800 mb-2">Chat Unavailable</h2>
        <p className="text-gray-500 text-sm leading-relaxed max-w-xs">
          This chat is currently unavailable. The host does not have an active subscription.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-dvh">
      {loading ? <Spinner /> : <p className="text-red-600">This chat could not be started. Please try again.</p>}
    </div>
  );
}