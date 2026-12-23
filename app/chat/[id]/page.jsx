"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { isDemoMode } from "@/app/utils/demoMode";

const ChatMain = dynamic(() => import("./ChatMain"), { ssr: false });
const ChatProvider = dynamic(() => import("@/app/contexts/ChatProvider").then((module) => module.ChatProvider), { ssr: false });
const DemoChatProvider = dynamic(() => import("@/app/contexts/DemoChatProvider").then((module) => module.DemoChatProvider), { ssr: false });
const SampleChatProvider = dynamic(() => import("@/app/contexts/SampleChatProvider"), { ssr: false });

export default function Page() {
  const { id } = useParams();

  if (isDemoMode) {
    return (
      <SampleChatProvider chatId={id}>
        <ChatMain />
      </SampleChatProvider>
    );
  }

  return id.startsWith("guest-") ? (
    <DemoChatProvider chatId={id} guest={false}>
      <ChatMain />
    </DemoChatProvider>
  ) : (
    <ChatProvider>
      <ChatMain />
    </ChatProvider>
  );
}
