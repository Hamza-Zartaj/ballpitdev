import { adminDb } from "@/app/config/firebase-admin";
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

export const POST = async (req) => {
  try {
    const { chatId } = await readJsonBody(req, { maxBytes: 4096 });

    if (!isValidId(chatId, { prefix: "guest-" })) {
      return Response.json({ error: "Valid chatId is required" }, { status: 400 });
    }

    const chatSnap = await adminDb.collection("demochats").doc(chatId).get();
    const chat = chatSnap.data();
    if (!chat?.creatorId) {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }

    const { default: fetchAllMessages } = await import("@/app/utils/fetchAllMessages");
    const messages = await fetchAllMessages(chatId);

    // Someone who only opened the link is not a lead, so there is nothing to save or email.
    if (!messages.some((message) => message.author === `guest-${chatId}`)) {
      return Response.json({ success: true, skipped: true }, { status: 200 });
    }

    const { default: transcriptController } = await import("@/app/controllers/transcriptController");
    const transcriptId = await transcriptController.saveTranscript(chatId, messages, {
      createdAt: chat.createdAt || new Date(),
      hostId: chat.creatorId,
      instantChatLink: `${getBaseUrl(req)}/instantChat/${chat.creatorId}/${chatId}`,
    });

    return Response.json({ success: true, transcriptId }, { status: 201 });
  } catch (error) {
    console.error("Error in POST /api/transcripts/save:", error.message);
    return Response.json(
      { success: false, error: "Failed to save transcript" },
      { status: error.status || 500 },
    );
  }
};
