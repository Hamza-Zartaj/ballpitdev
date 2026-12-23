"use client";

import { get, off, onChildAdded, onValue, push, ref, set } from "firebase/database";
import { increment } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { database } from "@/app/config/firebase";
import { findContact } from "../lib/contact";
import { getById, updateOne } from "../utils/firebase/firestore";

export const DemoChatContext = createContext();

const MSG_SENT = 0;

// Inactivity timeout duration (75 seconds)
export const INACTIVITY_TIMEOUT_MS = 75 * 1000;

const GREETING_REQUEST =
  "Start the conversation with a friendly greeting that introduces what products or services you offer";
const FALLBACK_GREETING =
  "Hi there! I'm here to help you learn about what we offer and answer any questions you might have. What brings you in today?";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const post = (path, body) =>
  fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

/**
 * One guest chat, seen by the visitor (`guest`) or by the host in the inbox.
 * The visitor's tab asks for the AI replies and writes them to the chat.
 */
export const DemoChatProvider = ({ children, chatId, guest, host }) => {
  const guestAuthor = `guest-${chatId}`;
  const hostAuthor = `demo-${chatId}`;
  const me = guest ? guestAuthor : hostAuthor;

  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hostName, setHostName] = useState("");
  const [aiPersonaName, setAiPersonaName] = useState("");
  const [chatEnded, setChatEnded] = useState(false);
  const chatEndedRef = useRef(false);
  const inactivityTimerRef = useRef(null);
  const replyIdRef = useRef(0); // goes up to cancel a reply that is still being prepared
  const greetedRef = useRef(false);

  /** Saves the transcript, emails it to the host and closes the chat. */
  const endChat = useCallback(async () => {
    if (chatEndedRef.current) return;
    chatEndedRef.current = true;
    setChatEnded(true);
    clearTimeout(inactivityTimerRef.current);

    try {
      const response = await post("/api/transcripts/save", { chatId, reason: "ended" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      console.error(`Error sending the transcript of ${chatId}:`, err);
    }

    try {
      await updateOne("demochats", chatId, { ended: true, endedAt: new Date() });
    } catch (err) {
      console.error("Error marking chat as ended:", err);
    }
  }, [chatId]);

  const resetInactivityTimer = useCallback(() => {
    clearTimeout(inactivityTimerRef.current);
    if (!chatEndedRef.current) inactivityTimerRef.current = setTimeout(endChat, INACTIVITY_TIMEOUT_MS);
  }, [endChat]);

  const setTyping = useCallback(
    (isTyping, author = me) => {
      if (!chatId) return;
      const typingRef = ref(database, `demoTyping/${chatId}/${author}`);
      set(typingRef, isTyping).catch(() => {});
    },
    [chatId, me]
  );

  useEffect(() => {
    if (!host) return;
    fetch(`/api/users?id=${host}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((user) => {
        setHostName(user?.name || "");
        setAiPersonaName(user?.personaSetting?.name || "");
      })
      .catch((err) => console.warn("Could not load host information:", err));
  }, [host]);

  useEffect(() => {
    if (!chatId) return;

    const messagesRef = ref(database, `demoMessages/${chatId}`);
    const seenKeys = new Set();
    let active = true;
    let stopListening = () => {};

    const pushFromAI = (content, type) =>
      push(messagesRef, {
        content,
        type,
        author: hostAuthor,
        created_at: new Date().toISOString(),
        isAI: true,
        status: MSG_SENT,
      });

    /** Asks for a reply. Returns null when the host has no subscription. */
    const askAI = async (chatHistory) => {
      const response = await post(`/api/users/persona/test?id=${chatId}`, { chatHistory });
      if (response.status === 402) return null;
      if (!response.ok) throw new Error(`AI reply failed: ${response.status}`);
      const { message, images } = await response.json();
      return { content: message.content, images };
    };

    const sendFromAI = async ({ content, images }) => {
      if (content) await pushFromAI(content, "text");
      for (const image of images) await pushFromAI(image, "media");
      await updateOne("demochats", chatId, {
        lastMessage: content || "Sent a photo",
        lastMessageAuthor: hostAuthor,
        lastMessageIsAI: true,
        lastMessageTime: new Date(),
      });
    };

    const greet = async () => {
      let greeting;
      try {
        greeting = await askAI([{ role: "user", content: GREETING_REQUEST }]);
        if (!greeting) return;
      } catch (err) {
        console.error("Error generating the greeting:", err);
        greeting = { content: FALLBACK_GREETING, images: [] };
      }
      await sendFromAI(greeting);
    };

    /** Waits a little, so several quick messages get one answer and a host can step in first. */
    const replyToGuest = async () => {
      const id = ++replyIdRef.current;
      const isCancelled = () => id !== replyIdRef.current || chatEndedRef.current;

      await wait(5000);
      if (isCancelled()) return;
      setTyping(true, hostAuthor);

      try {
        await wait(7000);
        if (isCancelled()) return;

        const history = Object.values((await get(messagesRef)).val() || {})
          .filter((message) => message.type === "text")
          .slice(-30)
          .map((message) => ({
            role: message.author === guestAuthor ? "user" : "assistant",
            content: message.content,
          }));
        const reply = await askAI(history);
        if (reply && !isCancelled()) await sendFromAI(reply);
      } catch (err) {
        console.error("Error answering the guest:", err);
      } finally {
        if (id === replyIdRef.current) setTyping(false, hostAuthor);
      }
    };

    const toMessage = (key, message) => ({
      id: key,
      isMe: message.author === me,
      type: message.type || "text",
      time: message.created_at,
      content: message.content,
      isAI: message.isAI === true,
    });

    const markRead = () => {
      if (!guest) updateOne("demochats", chatId, { unread: 0 }).catch(() => {});
    };

    const handleNewMessage = (snapshot) => {
      if (seenKeys.has(snapshot.key)) return;
      seenKeys.add(snapshot.key);
      const message = snapshot.val();

      resetInactivityTimer();
      setMessages((prev) => [...prev, toMessage(snapshot.key, message)]);
      markRead();
      if (!guest || message.isAI) return;

      if (message.author === hostAuthor) {
        // The host answered in person, so the assistant stays quiet.
        replyIdRef.current += 1;
        setTyping(false, hostAuthor);
      } else if (message.type === "text") {
        replyToGuest();
      }
    };

    const start = async () => {
      try {
        const chat = await getById("demochats", chatId);
        const saved = (await get(messagesRef)).val() || {};
        if (!active) return;

        if (chat?.ended) {
          chatEndedRef.current = true;
          setChatEnded(true);
        }
        Object.keys(saved).forEach((key) => seenKeys.add(key));
        setMessages(Object.entries(saved).map(([key, message]) => toMessage(key, message)));
        markRead();
        if (guest) setTyping(false, hostAuthor); // left over if the page was closed mid-reply

        const listener = onChildAdded(messagesRef, handleNewMessage);
        stopListening = () => off(messagesRef, "child_added", listener);
        resetInactivityTimer();

        if (guest && !chat?.ended && !seenKeys.size && !greetedRef.current) {
          greetedRef.current = true;
          greet().catch((err) => console.error("Error sending the greeting:", err));
        }
      } catch (err) {
        console.error("Error loading the chat:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    start();

    return () => {
      active = false;
      replyIdRef.current += 1;
      clearTimeout(inactivityTimerRef.current);
      stopListening();
    };
  }, [chatId, guest, guestAuthor, hostAuthor, me, resetInactivityTimer, setTyping]);

  // A closed tab can't run the timer, so the server takes over whenever the page is hidden.
  useEffect(() => {
    if (!guest || !chatId) return;
    const handleHidden = () => {
      if (document.visibilityState !== "hidden" || chatEndedRef.current) return;
      navigator.sendBeacon("/api/transcripts/save", JSON.stringify({ chatId, reason: "leaving" }));
    };
    document.addEventListener("visibilitychange", handleHidden);
    return () => document.removeEventListener("visibilitychange", handleHidden);
  }, [chatId, guest]);

  useEffect(() => {
    if (!chatId) return;
    const typingRef = ref(database, `demoTyping/${chatId}`);
    const listener = onValue(typingRef, (snapshot) => {
      const typing = snapshot.val() || {};
      setTypingUsers(Object.keys(typing).filter((author) => typing[author] === true && author !== me));
    });
    return () => off(typingRef, "value", listener);
  }, [chatId, me]);

  const sendMessage = useCallback(
    async (content, type = "text") => {
      if (chatEndedRef.current || !chatId) return;

      try {
        await push(ref(database, `demoMessages/${chatId}`), {
          content,
          type,
          author: me,
          created_at: new Date().toISOString(),
          isAI: false,
          status: MSG_SENT,
        });
        await updateOne("demochats", chatId, {
          lastMessage: type === "text" ? content : `Sent a ${content.type === "video" ? "video" : "photo"}`,
          lastMessageAuthor: me,
          lastMessageIsAI: false,
          lastMessageTime: new Date(),
          ...(guest && { unread: increment(1) }),
        });

        // Contact details make this a lead, so the host hears about it now. The chat goes on.
        if (guest && type === "text" && findContact([content])) {
          post("/api/transcripts/save", { chatId, reason: "lead" }).catch((err) =>
            console.error("Error sending the lead:", err)
          );
        }
      } catch (err) {
        console.error("Error sending the message:", err);
      }
    },
    [chatId, guest, me]
  );

  const contextValue = useMemo(
    () => ({
      messages,
      sendMessage,
      typingUsers,
      setTyping,
      recipientId: chatId,
      recipientName: `Guest ${chatId?.slice(-6)}`,
      loading,
      chatEnded, // exposed for UI to disable input
      hostName,
      aiPersonaName,
    }),
    [messages, sendMessage, typingUsers, setTyping, chatId, loading, chatEnded, hostName, aiPersonaName]
  );

  return <DemoChatContext.Provider value={contextValue}>{children}</DemoChatContext.Provider>;
};

export const useDemoChat = () => useContext(DemoChatContext);
