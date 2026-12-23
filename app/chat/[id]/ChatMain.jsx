"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import ChatHeader from "../common/ChatHeader";
import { ChatBubble, ChatClosed, ChatInput, Typing } from "../common/ChatParts";
import { useChat } from "@/app/contexts/ChatProvider";
import { useDemoChat } from "@/app/contexts/DemoChatProvider";
import { useAuth } from "@/app/contexts/AuthProvider";
import { isDemoMode } from "@/app/utils/demoMode";
import { Spinner } from "@/app/components/Spinner";

const ChatMain = () => {
  const { id } = useParams();

  // Only one of the two providers is mounted (see page.jsx).
  const guestChat = useDemoChat();
  const hostChat = useChat();
  const chatContext = guestChat ?? hostChat;
  const isDemo = Boolean(guestChat);

  const {
    sendMessage,
    messages,
    typingUsers,
    setChatId,
    recipientName,
    loading,
    setTyping,
    chatEnded,
  } = chatContext;
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const chatContainerRef = useRef(null);
  const headerRef = useRef(null);

  const [viewportHeight, setViewportHeight] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  // Detect if device is mobile
  useEffect(() => {
    const detectMobile = () => {
      const userAgent = navigator.userAgent || navigator.vendor || window.opera;
      const isMobileDevice =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          userAgent
        );
      const isSmallScreen = window.innerWidth <= 768; // Consider screens <= 768px as mobile
      setIsMobile(isMobileDevice || isSmallScreen);
    };

    detectMobile();
    window.addEventListener("resize", detectMobile);

    return () => {
      window.removeEventListener("resize", detectMobile);
    };
  }, []);



  useEffect(() => {
    if (!isDemo) {
      setChatId(id);
    }
  }, [id, setChatId, isDemo]);
  // Improved scroll behavior for chat
  useEffect(() => {
    const scrollToBottom = () => {
      
      if (chatContainerRef.current) {
        const scrollHeight = chatContainerRef.current.scrollHeight;
        const height = chatContainerRef.current.clientHeight;
        const maxScrollTop = scrollHeight - height;

        chatContainerRef.current.scrollTop =
          maxScrollTop > 0 ? maxScrollTop : 0;
      }
    };

    scrollToBottom();
    // Add small delay to ensure messages are rendered
    const timeoutId = setTimeout(scrollToBottom, 100);

    return () => clearTimeout(timeoutId);
  }, [messages]);

  // Auto-scroll when keyboard appears and handle viewport layout (mobile only)
  useEffect(() => {
    const chatContainer = chatContainerRef.current;
    if (!chatContainer || !isMobile) return; // Only apply on mobile devices

    const scrollToBottom = () => {
      chatContainer.scrollTop = chatContainer.scrollHeight;
    };

    // Handle keyboard open/close and viewport adjustments
    const handleViewportChange = () => {
      const visualViewport = window.visualViewport;
      if (!visualViewport) return;

      const currentHeight = visualViewport.height;
      const windowHeight = window.innerHeight;
      const isKeyboardOpen = currentHeight < windowHeight * 0.75;

      // Force exact height to eliminate gaps
      setViewportHeight(currentHeight);

      // Adjust body and html to exact viewport height
      document.body.style.height = currentHeight + "px";
      document.documentElement.style.height = currentHeight + "px";

      if (isKeyboardOpen) {
        // Auto-scroll to bottom when keyboard opens
        setTimeout(() => {
          scrollToBottom();
        }, 50);
      }
    };

    // Initial setup
    handleViewportChange();

    // Listen for visual viewport changes (keyboard open/close)
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleViewportChange);
    }

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener(
          "resize",
          handleViewportChange
        );
      }
    };
  }, [isMobile]);

  // Set viewport height after hydration
  useEffect(() => {
    const updateViewportHeight = () => {
      if (typeof window !== "undefined") {
        setViewportHeight(
          window.visualViewport
            ? window.visualViewport.height
            : window.innerHeight
        );
      }
    };

    updateViewportHeight();

    if (typeof window !== "undefined" && window.visualViewport) {
      window.visualViewport.addEventListener("resize", updateViewportHeight);
      return () => {
        window.visualViewport.removeEventListener(
          "resize",
          updateViewportHeight
        );
      };
    }
  }, []);

  // lock body scroll and handle keyboard layout (mobile only)
  useEffect(() => {
    if (!isMobile) return; // Only apply on mobile devices

    const setBodyHeight = () => {
      const height = window.visualViewport
        ? window.visualViewport.height
        : window.innerHeight;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      document.body.style.height = height + "px";
      document.documentElement.style.height = height + "px";
      document.body.style.position = "fixed";
      document.body.style.width = "100%";
      document.body.style.top = "0";
      document.body.style.left = "0";
      document.body.style.margin = "0";
      document.body.style.padding = "0";
      document.documentElement.style.margin = "0";
      document.documentElement.style.padding = "0";
    };

    setBodyHeight();

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", setBodyHeight);
    } else {
      window.addEventListener("resize", setBodyHeight);
    }

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", setBodyHeight);
      } else {
        window.removeEventListener("resize", setBodyHeight);
      }
      // Restore normal body styles when component unmounts or switches to desktop
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      document.body.style.height = "";
      document.documentElement.style.height = "";
      document.body.style.position = "";
      document.body.style.width = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.margin = "";
      document.body.style.padding = "";
      document.documentElement.style.margin = "";
      document.documentElement.style.padding = "";
    };
  }, [isMobile]);

  if (!isDemo && authLoading) {
    return <Spinner />;
  }

  if (!isDemo && !user) {
    router.push("/auth/signin");
    return null;
  }

  if (loading) {
    
    return <Spinner />;
  }

  

  if (!viewportHeight) return null;

  return (
    <div
      style={
        isMobile
          ? {
              // Mobile: Full screen with fixed positioning
              height: viewportHeight,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: "100%",
            }
          : {
              // Desktop/Large devices: Normal layout
              height: "100vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              position: "relative",
              maxWidth: "100%",
            }
      }
    >
      {/* Header */}
      <div
        ref={headerRef}
        onTouchStart={(e) => {
          if (isMobile) headerRef.current.touchStartY = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (!isMobile) return; // Only handle touch on mobile

          const touchStartY = headerRef.current.touchStartY || 0;
          const touchY = e.touches[0].clientY;
          const deltaY = touchStartY - touchY;

          // Only close keyboard on upward touch movement (deltaY > 0 means moving up)
          if (deltaY > 0) {
            const activeElement = document.activeElement;
            if (
              activeElement &&
              (activeElement.tagName === "INPUT" ||
                activeElement.tagName === "TEXTAREA")
            ) {
              activeElement.blur();
            }

            // Also blur any focused elements
            const inputs = document.querySelectorAll("input, textarea");
            inputs.forEach((input) => {
              if (input === activeElement) {
                input.blur();
              }
            });
          }
        }}
        onTouchEnd={() => {
          if (isMobile && headerRef.current) {
            headerRef.current.touchStartY = 0;
          }
        }}
        style={{
          flexShrink: 0,
          background: "#fff",
          zIndex: 10,
          position: isMobile ? "sticky" : "relative",
          top: isMobile ? 0 : "auto",
        }}
      >
        <ChatHeader
          name={isDemo && !isDemoMode ? id : recipientName || "Anonymous"}
          status="online"
          avatar="/assets/svgs/backbutton.svg"
        />
        <hr />
      </div>
      {/* Chat area */}
      <div
        ref={chatContainerRef}
        onTouchStart={(e) => {
          if (isMobile)
            chatContainerRef.current.touchStartY = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (!isMobile) return; // Only handle touch on mobile

          // Only handle touch move if we're at the bottom of chat
          const chatContainer = chatContainerRef.current;
          const threshold = 10; // 10px threshold for "at bottom"
          const isAtBottom =
            chatContainer.scrollTop >=
            chatContainer.scrollHeight - chatContainer.clientHeight - threshold;

          if (isAtBottom) {
            const touchStartY = chatContainerRef.current.touchStartY || 0;
            const touchY = e.touches[0].clientY;
            const deltaY = touchStartY - touchY;

            // Only close keyboard on upward touch movement (deltaY > 0 means moving up)
            if (deltaY > 0) {
              const activeElement = document.activeElement;
              if (
                activeElement &&
                (activeElement.tagName === "INPUT" ||
                  activeElement.tagName === "TEXTAREA")
              ) {
                activeElement.blur();
              }

              // Also blur any focused elements
              const inputs = document.querySelectorAll("input, textarea");
              inputs.forEach((input) => {
                if (input === activeElement) {
                  input.blur();
                }
              });
            }
          }
        }}
        onTouchEnd={() => {
          if (isMobile && chatContainerRef.current) {
            chatContainerRef.current.touchStartY = 0;
          }
        }}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1.5rem",
          background: "#fafafa",
          position: "relative",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {messages.length > 0 ? (
          <>
            {messages.map((item) => (
              <ChatBubble
                key={item.time + item.id}
                isMe={item.isMe}
                type={item.type}
                content={item.content}
                time={item.time}
              />
            ))}
            {typingUsers.length === 2 ? (
              <Typing name={recipientName} />
            ) : typingUsers.length === 1 &&
              typingUsers[0] !== user?.uid ? (
              <Typing name={recipientName} />
            ) : (
              <></>
            )}
          </>
        ) : (
          <p className="h-full flex items-center justify-center text-center text-gray-600">
            No messages yet. Say hello to start the conversation.
          </p>
        )}
      </div>
      {/* Input — disabled when chat has timed out */}
      <div
        style={
          isMobile
            ? {
                // Mobile: Sticky positioning for keyboard handling
                flexShrink: 0,
                background: "#fff",
                zIndex: 10,
                position: "sticky",
                bottom: 0,
                marginTop: "auto",
              }
            : {
                // Desktop: Normal flow
                flexShrink: 0,
                background: "#fff",
                zIndex: 10,
                position: "relative",
              }
        }
      >
        <hr />
        {isDemo && chatEnded ? (
          <ChatClosed />
        ) : (
          <ChatInput sendMessage={sendMessage} setTyping={setTyping} mediaFolder="medias" />
        )}
      </div>

    </div>
  );
};

export default ChatMain;
