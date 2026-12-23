import "server-only";

import { after } from "next/server";
import { adminDb } from "../config/firebase-admin";
import { findContact } from "../lib/contact";
import { sendTranscriptEmail } from "../services/emailService";
import { sendToGoogleSheets } from "../services/spreadsheetService";
import fetchAllMessages from "../utils/fetchAllMessages";

// A little longer than the 75 seconds in the visitor's browser, so an open tab always closes the chat itself.
const QUIET_MS = 80 * 1000;
const MAX_QUIET_CHECKS = 3; // has to fit in the route's maxDuration

const contentToText = (content) => {
  if (!content || typeof content === "string") return content || null;
  // A shared photo or video: { url, name, type }
  return content.url ? [content.name, content.url].filter(Boolean).join(": ") : JSON.stringify(content);
};

/** Saves (or replaces) the transcript of a guest chat, then copies it to Google Sheets. */
const saveTranscript = async (chatId, chat, host, messages, { instantChatLink, endedAt }) => {
  const hostId = chat.creatorId;
  const transcript = {
    chatId,
    chatType: "instant",
    messages: messages.map((message) => ({ ...message, content: contentToText(message.content) })),
    participants: { guest: chatId, host: hostId },
    metadata: {
      createdAt: chat.createdAt || new Date(),
      endedAt,
      messageCount: messages.length,
      hostId,
      hostName: host.name || null,
      hostEmail: host.email || null,
      guestId: chatId,
      instantChatLink,
    },
    instantChatLink,
    savedAt: new Date(),
  };

  await adminDb.collection("chatTranscripts").doc(chatId).set(transcript);

  if (process.env.GOOGLE_SHEETS_SPREADSHEET_ID) {
    // after() keeps the server running until the copy is done, without making the visitor wait.
    after(() =>
      sendToGoogleSheets(transcript).catch((error) =>
        console.error(`Copying transcript ${chatId} to Google Sheets failed:`, error.message)
      )
    );
  }

  return transcript;
};

const transcriptController = {
  /**
   * Saves a guest chat and emails it to the host. A host gets at most two emails per chat:
   * - "lead": as soon as the visitor leaves contact details. The chat stays open.
   * - "ended": when the chat is over, unless the visitor wrote nothing since the lead email.
   */
  deliver: async (chatId, reason, baseUrl) => {
    const isLead = reason === "lead";
    const chatRef = adminDb.collection("demochats").doc(chatId);
    const chat = (await chatRef.get()).data();
    if (!chat?.creatorId) return { found: false };
    if (chat.ended) return { found: true, emailed: false };

    const messages = await fetchAllMessages(chatId);
    const guestMessages = messages.filter((message) => message.author === `guest-${chatId}`);
    const contact = findContact(
      guestMessages.filter(({ type, content }) => type === "text" && content).map(({ content }) => content)
    );
    // Someone who only opened the link is not a lead, so there is nothing to save or email.
    if (!guestMessages.length || (isLead && !contact)) return { found: true, emailed: false };

    const hosts = await adminDb.collection("users").where("uid", "==", chat.creatorId).limit(1).get();
    const host = hosts.empty ? {} : hosts.docs[0].data();
    const transcript = await saveTranscript(chatId, chat, host, messages, {
      instantChatLink: `${baseUrl}/instantChat/${chat.creatorId}/${chatId}`,
      endedAt: isLead ? null : new Date(),
    });

    // Claimed in a transaction, so two requests at once can't send the same email twice.
    const field = isLead ? "leadEmail" : "transcriptEmail";
    const wantsEmail = Boolean(host.email) && host.notificationstate !== false;
    const claimed =
      wantsEmail &&
      (await adminDb.runTransaction(async (transaction) => {
        const { leadEmail, [field]: alreadySent } = (await transaction.get(chatRef)).data();
        if (alreadySent || leadEmail?.guestMessages === guestMessages.length) return false;
        transaction.set(
          chatRef,
          { [field]: { sentAt: new Date(), guestMessages: guestMessages.length } },
          { merge: true }
        );
        return true;
      }));

    if (claimed) {
      const result = await sendTranscriptEmail(host.email, {
        chatId,
        contact,
        isLead,
        messageCount: messages.length,
        messages: transcript.messages.map((message) => {
          const fromHost = message.author === `demo-${chatId}`;
          return {
            text: message.content || "",
            sender: fromHost ? "host" : "guest",
            senderName: message.isAI ? "AI assistant" : fromHost ? "You" : "Visitor",
          };
        }),
      });
      if (!result.success) {
        await chatRef.set({ [field]: null }, { merge: true });
        throw new Error(result.error || "Failed to send transcript email");
      }
    }

    if (!isLead) await chatRef.set({ ended: true, endedAt: new Date() }, { merge: true });
    return { found: true, emailed: claimed };
  },

  /**
   * For a visitor whose page was hidden or closed: closing a tab, reloading and switching apps look
   * the same, so this waits and only ends the chat once it has gone quiet.
   * shortcut: waits inside the request, move to a scheduled job if the host can't run it for 4 minutes.
   */
  endWhenQuiet: async (chatId, baseUrl) => {
    let count = (await fetchAllMessages(chatId)).length;
    if (!count) return;
    for (let check = 0; check < MAX_QUIET_CHECKS; check++) {
      await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
      const latest = (await fetchAllMessages(chatId)).length;
      if (latest === count) return transcriptController.deliver(chatId, "ended", baseUrl);
      count = latest;
    }
  },
};

export default transcriptController;
