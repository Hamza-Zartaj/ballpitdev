"use client";

import dynamic from "next/dynamic";
import AppShell from "./components/AppShell";
import { NewNotificationProvider } from "./contexts/NewNotificationProvider";

const AuthProvider = dynamic(() => import("./contexts/AuthProvider").then((module) => module.AuthProvider), { ssr: false });

export default function ClientLayout({ children }) {
  return (
    <AuthProvider>
      <AppShell>
        <NewNotificationProvider>{children}</NewNotificationProvider>
      </AppShell>
    </AuthProvider>
  );
}
