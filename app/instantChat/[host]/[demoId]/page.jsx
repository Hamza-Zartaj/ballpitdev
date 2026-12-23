"use client";

import { useEffect, useRef, useState } from "react";
import ConsentModal from "@/app/chat/[id]/ConsentModal";
import { useParams } from "next/navigation";
import ChatHeader from "@/app/chat/common/ChatHeader";
import { ChatBubble, ChatClosed, ChatInput, Typing } from "@/app/chat/common/ChatParts";
import { useDemoChat, DemoChatProvider } from "@/app/contexts/DemoChatProvider";
import SampleChatProvider from "@/app/contexts/SampleChatProvider";
import { Spinner } from "@/app/components/Spinner";
import { isDemoMode } from "@/app/utils/demoMode";
import { ref, push } from "firebase/database";
import { database } from "@/app/config/firebase";
import { updateOne } from "@/app/utils/firebase/firestore";

/**
 * DemoChatMain: Renders the chat UI using demo context.
 */
const DemoChatMain = () => {
  const {
    sendMessage,
    messages,
    typingUsers,
    recipientName,
    recipientId,
    loading,
    setTyping,
    chatEnded,
    hostName,
    hostAvatar,
    aiPersonaName,
  } = useDemoChat();

  // ✅ Hooks must come first
  const chatContainerRef = useRef(null);
  const containerRef = useRef(null);

  const [showConsentModal, setShowConsentModal] = useState(false);
  const greetingSentRef = useRef(false);

  // Lock html/body and block all page-level scrolling (including iOS Safari)
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    // Save original values
    const saved = {
      htmlOverflow: html.style.overflow,
      htmlHeight: html.style.height,
      htmlPosition: html.style.position,
      htmlWidth: html.style.width,
      htmlTouchAction: html.style.touchAction,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyHeight: body.style.height,
      bodyPosition: body.style.position,
      bodyWidth: body.style.width,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyTouchAction: body.style.touchAction,
      bodyOverscroll: body.style.overscrollBehavior,
    };

    // Pin html + body to the viewport
    html.style.overflow = "hidden";
    html.style.height = "100%";
    html.style.position = "fixed";
    html.style.width = "100%";
    html.style.touchAction = "none";
    html.style.overscrollBehavior = "none";

    body.style.overflow = "hidden";
    body.style.height = "100%";
    body.style.position = "fixed";
    body.style.width = "100%";
    body.style.top = "0";
    body.style.left = "0";
    body.style.touchAction = "none";
    body.style.overscrollBehavior = "none";

    // iOS Safari ignores overflow:hidden on body — intercept touchmove
    // Allow scrolling only in the messages and the consent text
    const blockTouchMove = (e) => {
      if (e.target.closest?.("[data-scroll]")) return;
      e.preventDefault();
    };
    document.addEventListener("touchmove", blockTouchMove, { passive: false });

    return () => {
      html.style.overflow = saved.htmlOverflow;
      html.style.height = saved.htmlHeight;
      html.style.position = saved.htmlPosition;
      html.style.width = saved.htmlWidth;
      html.style.touchAction = saved.htmlTouchAction;
      html.style.overscrollBehavior = saved.htmlOverscroll;
      body.style.overflow = saved.bodyOverflow;
      body.style.height = saved.bodyHeight;
      body.style.position = saved.bodyPosition;
      body.style.width = saved.bodyWidth;
      body.style.top = saved.bodyTop;
      body.style.left = saved.bodyLeft;
      body.style.touchAction = saved.bodyTouchAction;
      body.style.overscrollBehavior = saved.bodyOverscroll;
      document.removeEventListener("touchmove", blockTouchMove);
    };
  }, []);

  // Track visual viewport height to handle mobile keyboard
  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;

    const handleResize = () => {
      // Use visualViewport.height which shrinks when the keyboard opens
      if (containerRef.current) {
        containerRef.current.style.height = `${vv.height}px`;
      }
      // Prevent the page from scrolling behind the keyboard
      window.scrollTo(0, 0);
    };

    const handleScroll = () => window.scrollTo(0, 0);

    handleResize();
    vv.addEventListener("resize", handleResize);
    vv.addEventListener("scroll", handleScroll);

    return () => {
      vv.removeEventListener("resize", handleResize);
      vv.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Show consent modal if not previously accepted (both must be accepted)
  useEffect(() => {
    const consent = localStorage.getItem("chat_consent");
    const instantConsent = localStorage.getItem("instant_chat_consent");
    if (consent !== "true" || instantConsent !== "true") {
      setShowConsentModal(true);
    }
  }, []);

  // Mark instant chat consent when modal is accepted
  const handleConsentAccepted = () => {
    localStorage.setItem("instant_chat_consent", "true");
    setShowConsentModal(false);
  };

  // scroll to bottom on new messages
  useEffect(() => {
    const scrollToBottom = () => {
      const el = chatContainerRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
    };

    const rafId = requestAnimationFrame(scrollToBottom);
    return () => cancelAnimationFrame(rafId);
  }, [messages]);

  // Send greeting message immediately when chat loads (AI-generated)
  useEffect(() => {
    if (!recipientId || greetingSentRef.current) return;
    if (messages.length > 0) return;

    greetingSentRef.current = true;

    const sendGreeting = async () => {
      try {
        // Generate AI greeting using Persona API
        // The API uses chatHistory, so we need to include a user message asking for a greeting
        const res = await fetch(`/api/users/persona/test?id=${recipientId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message:
              "Start the conversation with a friendly greeting that introduces what products or services you offer",
            chatHistory: [
              {
                role: "user",
                content:
                  "Start the conversation with a friendly greeting that introduces what products or services you offer",
              },
            ],
          }),
        });

        // 402 = host has no active subscription — skip AI greeting silently
        if (res.status === 402) {
          console.warn("Host subscription inactive — skipping AI greeting");
          return;
        }

        if (!res.ok) {
          throw new Error("Failed to generate greeting");
        }

        const { message: aiMessage } = await res.json();
        const greetingText =
          typeof aiMessage === "string"
            ? aiMessage
            : aiMessage?.content || "Hello! How can I help you today?";

        const messagesRef = ref(database, `demoMessages/${recipientId}/`);
        await push(messagesRef, {
          content: greetingText,
          type: "text",
          author: `demo-${recipientId}`,
          created_at: new Date().toISOString(),
          isAI: true,
          status: 0, // MSG_SENT
        });

        // Update chat document
        await updateOne("demochats", recipientId, {
          lastMessage: greetingText,
          lastMessageAuthor: `demo-${recipientId}`,
          lastMessageTime: new Date(),
          unread: 1,
        });
      } catch (error) {
        console.error("Error generating/sending greeting message:", error);
        // Fallback to default greeting if AI generation fails
        try {
          const messagesRef = ref(database, `demoMessages/${recipientId}/`);
          await push(messagesRef, {
            content:
              "Hi there! I'm here to help you learn about what we offer and answer any questions you might have. What brings you in today?",
            type: "text",
            author: `demo-${recipientId}`,
            created_at: new Date().toISOString(),
            isAI: true,
            status: 0,
          });
          await updateOne("demochats", recipientId, {
            lastMessage:
              "Hi there! I'm here to help you learn about what we offer and answer any questions you might have. What brings you in today?",
            lastMessageAuthor: `demo-${recipientId}`,
            lastMessageTime: new Date(),
            unread: 1,
          });
        } catch (fallbackError) {
          console.error("Error sending fallback greeting:", fallbackError);
        }
      }
    };

    // Send greeting immediately
    sendGreeting();
  }, [recipientId, messages.length]);

  // ✅ Conditional rendering after all hooks
  if (!recipientId || !recipientId.startsWith("guest-")) {
    return <p className="text-red-600 p-4">This chat link is not valid.</p>;
  }

  if (loading) {
    return <Spinner />;
  }

  return (
    <div
      ref={containerRef}
      style={{
        height: "100dvh",
        width: "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        maxWidth: "528px",
        margin: "0 auto",
        background: "#fff",
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "#fff",
          zIndex: 10,
          flexShrink: 0,
          width: "100%",
        }}
      >
        <ChatHeader
          name={hostName || recipientName}
          status="online"
          avatar="/assets/svgs/backbutton.svg"
          url={hostAvatar || recipientId}
          showBackButton={false}
        />
        <hr />
      </div>

      {/* Chat area */}
      <div
        ref={chatContainerRef}
        data-scroll
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1.5rem",
          background: "#fafafa",
          WebkitOverflowScrolling: "touch",
          minHeight: 0,
        }}
      >
        {messages.length > 0 && (
          <>
            {messages.map((item, idx) => (
              <ChatBubble
                key={item.id || `${item.time}-${item.author}-${idx}`}
                isMe={item.isMe ?? !item.isAI}
                type={item.type}
                content={item.content}
                time={item.time}
                isAI={item.isAI}
              />
            ))}
            {typingUsers.length > 0 && <Typing name={aiPersonaName || recipientName} />}
          </>
        )}
      </div>

      {/* Input — disabled when chat has timed out */}
      <div
        style={{
          background: "#fff",
          zIndex: 10,
          flexShrink: 0,
          width: "100%",
        }}
      >
        <hr />
        {chatEnded ? (
          <ChatClosed />
        ) : (
          <ChatInput sendMessage={sendMessage} setTyping={setTyping} mediaFolder="demoMedias" />
        )}
      </div>
      {showConsentModal && <ConsentModal onClose={handleConsentAccepted} />}
    </div>
  );
};

export default function Page() {
  const { demoId, host } = useParams();

  const Provider = isDemoMode ? SampleChatProvider : DemoChatProvider;

  return (
    <Provider chatId={demoId} host={host} guest>
      <DemoChatMain />
    </Provider>
  );
}
