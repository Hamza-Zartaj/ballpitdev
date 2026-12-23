"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DemoChatContext, INACTIVITY_TIMEOUT_MS } from "./DemoChatProvider";
import { SAMPLE_CHATS, SAMPLE_GREETING, SAMPLE_USER, sampleReply } from "../utils/sampleData";

const REPLY_DELAY_MS = 1500;
const LEAD_REPLIES = ["Great, thank you!", "Could you send me that by email too?"];

const newMessage = (content, isMe, type = "text") => ({
  id: crypto.randomUUID(),
  content,
  isMe,
  type,
  time: new Date().toISOString(),
});

/** Demo mode's stand-in for DemoChatProvider: same context, scripted replies, no Firebase. */
export default function SampleChatProvider({ chatId, guest = false, children }) {
  const sample = SAMPLE_CHATS.find((chat) => chat.id === chatId) ?? SAMPLE_CHATS[0];
  const [messages, setMessages] = useState(() =>
    guest ? [newMessage(SAMPLE_GREETING, false)] : sample.messages
  );
  const [typingUsers, setTypingUsers] = useState([]);
  const [chatEnded, setChatEnded] = useState(false);
  const replyCount = useRef(0);
  const replyTimer = useRef(null);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  // Same rule as the live app: a guest chat closes after 75 quiet seconds.
  useEffect(() => {
    if (!guest) return;
    const timer = setTimeout(() => setChatEnded(true), INACTIVITY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [guest, messages]);

  const sendMessage = useCallback(
    (content, type = "text") => {
      setMessages((prev) => [...prev, newMessage(content, true, type)]);

      const index = replyCount.current;
      const reply = guest ? sampleReply(index) : LEAD_REPLIES[index];
      if (!reply) return;

      setTypingUsers(["sample"]);
      clearTimeout(replyTimer.current);
      replyTimer.current = setTimeout(() => {
        replyCount.current += 1;
        setTypingUsers([]);
        setMessages((prev) => [...prev, newMessage(reply, false)]);
      }, REPLY_DELAY_MS);
    },
    [guest]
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
