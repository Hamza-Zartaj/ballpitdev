"use client";

import dynamic from "next/dynamic";
import AppShell from "./components/AppShell";
import { NewNotificationProvider } from "./contexts/NewNotificationProvider";
import { isDemoMode } from "./utils/demoMode";

const AuthProvider = dynamic(() => import("./contexts/AuthProvider").then((module) => module.AuthProvider), { ssr: false });
const ChatProvider = dynamic(() => import("./contexts/ChatProvider").then((module) => module.ChatProvider), { ssr: false });

export default function ClientLayout({ children }) {
  const content = (
    <AppShell>
      <NewNotificationProvider>{children}</NewNotificationProvider>
    </AppShell>
  );

  return (
    <AuthProvider>
      {isDemoMode ? content : <ChatProvider>{content}</ChatProvider>}
    </AuthProvider>
  );
}
