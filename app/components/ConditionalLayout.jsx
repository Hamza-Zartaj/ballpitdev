"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import AppShell from "./AppShell";

const ClientLayout = dynamic(() => import("../clientlayout"), { ssr: false });

const pickLayout = (pathname, children) => {
  if (pathname === "/") {
    return <div className="w-full min-h-screen flex flex-col">{children}</div>;
  }
  // Guests have no account, so their chat skips the auth and chat providers.
  if (pathname.startsWith("/instantChat/")) return <AppShell>{children}</AppShell>;
  return <ClientLayout>{children}</ClientLayout>;
};

export default function ConditionalLayout({ children }) {
  return <MotionConfig reducedMotion="user">{pickLayout(usePathname(), children)}</MotionConfig>;
}
