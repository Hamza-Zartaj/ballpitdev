"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { isDemoMode } from "@/app/utils/demoMode";

const ChatMain = dynamic(() => import("./ChatMain"), { ssr: false });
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

  if (!id.startsWith("guest-")) return <p className="text-red-600 p-4">This chat link is not valid.</p>;

  return (
    <DemoChatProvider chatId={id} guest={false}>
      <ChatMain />
    </DemoChatProvider>
  );
}
