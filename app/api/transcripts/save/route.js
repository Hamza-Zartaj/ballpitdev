import { adminDb } from "@/app/config/firebase-admin";
import { getAuthenticatedUser } from "@/app/utils/serverAuth";
import { isValidId, readJsonBody } from "@/app/utils/apiValidation";

export const runtime = "nodejs";

const getBaseUrl = (req) => {
  const configured = process.env.APP_URL || process.env.VERCEL_URL;
  if (configured) {
    return configured.startsWith("http://") || configured.startsWith("https://")
      ? configured.replace(/\/$/, "")
      : `https://${configured}`;
  }

  return new URL(req.url).origin;
};

const buildInstantMetadata = (req, chatId, chat = {}) => ({
  createdAt: chat.createdAt || new Date(),
  endedAt: new Date(),
  hostId: chat.creatorId || null,
  hostName: null,
  guestId: chatId,
  host: `demo-${chatId}`,
  guest: `guest-${chatId}`,
  instantChatLink: chat.creatorId
    ? `${getBaseUrl(req)}/instantChat/${chat.creatorId}/${chatId}`
    : null,
});

const buildRegularMetadata = (chatId, chat = {}, requesterUid) => {
  const otherUser = Array.isArray(chat.users)
    ? chat.users.find((uid) => uid !== requesterUid)
    : null;

  return {
    createdAt: chat.createdAt || new Date(),
    endedAt: new Date(),
    hostId: otherUser,
    guestId: requesterUid,
    host: otherUser,
    guest: requesterUid,
  };
};

export const POST = async (req) => {
  try {
    const body = await readJsonBody(req, { maxBytes: 1024 * 1024 });
    const { chatId, chatType } = body;

    if (!chatId || !chatType) {
      return Response.json(
        { error: "chatId and chatType are required" },
        { status: 400 },
      );
    }

    if (!["instant", "regular"].includes(chatType)) {
      return Response.json(
        { error: "chatType must be 'instant' or 'regular'" },
        { status: 400 },
      );
    }

    let metadata;

    if (chatType === "instant") {
      if (!isValidId(chatId, { prefix: "guest-" })) {
        return Response.json({ error: "Invalid instant chat id" }, { status: 400 });
      }

      const chatSnap = await adminDb.collection("demochats").doc(chatId).get();
      if (!chatSnap.exists) {
        return Response.json({ error: "Instant chat not found" }, { status: 404 });
      }

      metadata = buildInstantMetadata(req, chatId, chatSnap.data());
    } else {
      if (!isValidId(chatId)) {
        return Response.json({ error: "Invalid chat id" }, { status: 400 });
      }

      const authUser = await getAuthenticatedUser(req);
      if (!authUser) {
        return Response.json({ error: "Authentication required" }, { status: 401 });
      }

      const chatSnap = await adminDb.collection("chats").doc(chatId).get();
      if (!chatSnap.exists) {
        return Response.json({ error: "Chat not found" }, { status: 404 });
      }

      const chat = chatSnap.data();
      if (!Array.isArray(chat.users) || !chat.users.includes(authUser.uid)) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }

      metadata = buildRegularMetadata(chatId, chat, authUser.uid);
    }

    const { default: fetchAllMessages } = await import("@/app/utils/fetchAllMessages");
    const messages = await fetchAllMessages(chatId, chatType);
    if (!messages.length) {
      return Response.json({ error: "No messages found for this chat" }, { status: 400 });
    }

    const { default: transcriptController } = await import("@/app/controllers/transcriptController");
    const transcriptId = await transcriptController.saveTranscript(
      chatId,
      chatType,
      messages,
      metadata,
    );

    return Response.json(
      {
        success: true,
        transcriptId,
        message: "Transcript saved successfully",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error in POST /api/transcripts/save:", error.message);
    return Response.json(
      {
        success: false,
        error: error.message || "Failed to save transcript",
      },
      { status: error.status || (error.message?.includes("required") ? 400 : 500) },
    );
  }
};
