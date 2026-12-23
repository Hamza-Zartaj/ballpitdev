// app/api/sms/send/route.js

import { sendTranscriptEmail } from "@/app/services/emailService";
import { adminDb } from "@/app/config/firebase-admin";
import { isValidId, readJsonBody } from "@/app/utils/apiValidation";

export const runtime = "nodejs";

const EMAIL_RETRY_AFTER_MS = 5 * 60 * 1000;

export async function POST(req) {
  let chatId;

  try {
    ({ chatId } = await readJsonBody(req, { maxBytes: 4096 }));

    if (!isValidId(chatId, { prefix: "guest-" })) {
      return Response.json({ error: "Valid chatId is required" }, { status: 400 });
    }

    const chatRef = adminDb.collection("demochats").doc(chatId);
    const gate = await adminDb.runTransaction(async (transaction) => {
      const chatSnap = await transaction.get(chatRef);
      if (!chatSnap.exists) {
        return { ok: false, status: 404, body: { error: "Chat not found" } };
      }

      const chat = chatSnap.data();
      if (!chat.creatorId) {
        return { ok: false, status: 404, body: { error: "Could not determine host for this chat" } };
      }

      if (chat.transcriptEmailSent === true) {
        return { ok: false, status: 200, body: { success: true, skipped: true, reason: "Transcript email already sent" } };
      }

      const sendingAt = chat.transcriptEmailSendingAt?.toDate?.() || chat.transcriptEmailSendingAt;
      if (sendingAt && Date.now() - new Date(sendingAt).getTime() < EMAIL_RETRY_AFTER_MS) {
        return { ok: false, status: 202, body: { success: true, skipped: true, reason: "Transcript email already queued" } };
      }

      transaction.set(
        chatRef,
        {
          transcriptEmailStatus: "sending",
          transcriptEmailSendingAt: new Date(),
        },
        { merge: true },
      );

      return { ok: true, chat };
    });

    if (!gate.ok) {
      return Response.json(gate.body, { status: gate.status });
    }

    const hostSnap = await adminDb
      .collection("users")
      .where("uid", "==", gate.chat.creatorId)
      .limit(1)
      .get();

    const hostUser = hostSnap.empty ? null : hostSnap.docs[0].data();
    if (!hostUser?.email || hostUser.notificationstate === false) {
      await chatRef.set(
        {
          transcriptEmailStatus: "skipped",
          transcriptEmailSkippedAt: new Date(),
          ended: true,
          endedAt: new Date(),
        },
        { merge: true },
      );

      return Response.json(
        { success: false, skipped: true, reason: "The host has no email address or switched these emails off" },
        { status: 200 },
      );
    }

    const transcript = (await adminDb.collection("chatTranscripts").doc(chatId).get()).data();
    if (!transcript) {
      await chatRef.set(
        {
          transcriptEmailStatus: "failed",
          transcriptEmailError: "Transcript not found",
          transcriptEmailFailedAt: new Date(),
        },
        { merge: true },
      );

      return Response.json({ error: "Transcript not found for this chat" }, { status: 404 });
    }

    const formattedTranscript = {
      ...transcript,
      messageCount: transcript.metadata?.messageCount || transcript.messages?.length || 0,
      messages: (transcript.messages || [])
        .map((msg) => ({
          ...msg,
          text: msg.content || msg.text || "",
          sender: msg.author === `demo-${chatId}` ? "host" : "guest",
          senderName: msg.isAI ? "AI assistant" : msg.author === `demo-${chatId}` ? "You" : "Visitor",
        })),
    };

    const result = await sendTranscriptEmail(hostUser.email, formattedTranscript);
    if (!result.success) {
      throw new Error(result.error || "Failed to send transcript email");
    }

    await chatRef.set(
      {
        ended: true,
        endedAt: new Date(),
        transcriptEmailSent: true,
        transcriptEmailSentAt: new Date(),
        transcriptEmailStatus: "sent",
      },
      { merge: true },
    );

    return Response.json({ success: true, messageId: result.messageId }, { status: 200 });
  } catch (error) {
    console.error("Error in POST /api/sms/send:", error.message);

    if (chatId && isValidId(chatId, { prefix: "guest-" })) {
      await adminDb.collection("demochats").doc(chatId).set(
        {
          transcriptEmailStatus: "failed",
          transcriptEmailError: error.message || "Failed to send transcript email",
          transcriptEmailFailedAt: new Date(),
        },
        { merge: true },
      ).catch(() => {});
    }

    return Response.json(
      {
        success: false,
        error: error.message || "Failed to send transcript email",
      },
      { status: 500 },
    );
  }
}