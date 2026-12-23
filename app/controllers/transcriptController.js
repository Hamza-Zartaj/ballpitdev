import "server-only";

import { after } from "next/server";
import { adminDb } from "../config/firebase-admin";
import { sendToGoogleSheets } from "../services/spreadsheetService";

const contentToText = (content) => {
  if (!content || typeof content === "string") return content || null;
  // A shared photo or video: { url, name, type }
  return content.url ? [content.name, content.url].filter(Boolean).join(": ") : JSON.stringify(content);
};

const transcriptController = {
  /** Saves (or replaces) the transcript of a guest chat, then copies it to Google Sheets. */
  saveTranscript: async (chatId, messages, { createdAt, hostId, instantChatLink }) => {
    const hosts = await adminDb.collection("users").where("uid", "==", hostId).limit(1).get();
    const host = hosts.empty ? {} : hosts.docs[0].data();

    const transcript = {
      chatId,
      chatType: "instant",
      messages: messages.map((message) => ({ ...message, content: contentToText(message.content) })),
      participants: { guest: chatId, host: hostId },
      metadata: {
        createdAt,
        endedAt: new Date(),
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

    return chatId;
  },
};

export default transcriptController;
