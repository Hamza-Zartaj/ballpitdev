"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DemoChatContext, INACTIVITY_TIMEOUT_MS } from "./DemoChatProvider";
import { findContact } from "../lib/contact";
import { SAMPLE_CHATS, SAMPLE_GREETING, SAMPLE_USER, sampleReply } from "../utils/sampleData";

const REPLY_DELAY_MS = 1500;
const LEAD_REPLIES = ["Great, thank you!", "Could you send me that by email too?"];

const newMessage = (content, isMe, type = "text", isAI = false) => ({
  id: crypto.randomUUID(),
  content,
  isMe,
  isAI,
  type,
  time: new Date().toISOString(),
});

/** Demo mode's stand-in for DemoChatProvider: same context, scripted replies, no Firebase. */
export default function SampleChatProvider({ chatId, guest = false, children }) {
  const sample = SAMPLE_CHATS.find((chat) => chat.id === chatId) ?? SAMPLE_CHATS[0];
  const [messages, setMessages] = useState(() =>
    guest ? [newMessage(SAMPLE_GREETING, false, "text", true)] : sample.messages
  );
  const [typingUsers, setTypingUsers] = useState([]);
  const [chatEnded, setChatEnded] = useState(false);
  const messagesRef = useRef(messages);
  const replyTimer = useRef(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  // Same rule as the live app: a guest chat closes after 75 quiet seconds.
  useEffect(() => {
    if (!guest) return;
    const timer = setTimeout(() => setChatEnded(true), INACTIVITY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [guest, messages]);

  const sendMessage = useCallback(
    (content, type = "text") => {
      const next = [...messagesRef.current, newMessage(content, true, type)];
      const contact = guest && type === "text" && findContact([content]);
      if (contact && !next.some((message) => message.type === "lead")) {
        next.push(newMessage({ hostName: SAMPLE_USER.name.split(" ")[0], ...contact }, false, "lead"));
      }
      setMessages(next);

      const answered = next.filter((message) => message.isMe).length - sample.messages.filter((message) => message.isMe).length;
      const { content: reply, images } = guest
        ? sampleReply(next)
        : { content: LEAD_REPLIES[answered - 1], images: [] };
      if (!reply) return;

      setTypingUsers(["sample"]);
      clearTimeout(replyTimer.current);
      replyTimer.current = setTimeout(() => {
        setTypingUsers([]);
        setMessages((prev) => [
          ...prev,
          newMessage(reply, false, "text", guest),
          ...images.map((image) => newMessage(image, false, "media", guest)),
        ]);
      }, REPLY_DELAY_MS);
    },
    [guest, sample]
  );

  const setTyping = useCallback(() => {}, []);

  const value = useMemo(
    () => ({
      messages,
      sendMessage,
      typingUsers,
      setTyping,
      chatEnded,
      loading: false,
      recipientId: chatId,
      recipientName: guest ? SAMPLE_USER.personaSetting.name : sample.name,
      hostName: SAMPLE_USER.name,
      aiPersonaName: SAMPLE_USER.personaSetting.name,
    }),
    [messages, sendMessage, typingUsers, setTyping, chatEnded, chatId, guest, sample.name]
  );

  return <DemoChatContext.Provider value={value}>{children}</DemoChatContext.Provider>;
}
