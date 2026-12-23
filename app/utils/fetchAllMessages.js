import "server-only";

import { adminRtdb } from "@/app/config/firebase-admin";

/** Every message of a guest chat, oldest first. */
export default async function fetchAllMessages(chatId) {
  const messages = (await adminRtdb.ref(`demoMessages/${chatId}`).get()).val() || {};
  return Object.entries(messages)
    .map(([id, message]) => ({
      id,
      author: message.author || null,
      content: message.content || null,
      type: message.type || "text",
      created_at: message.created_at || null,
      isAI: message.isAI === true,
      status: message.status ?? 0,
    }))
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}
