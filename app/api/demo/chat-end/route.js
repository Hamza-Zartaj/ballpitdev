// app/api/demo/chat-end/route.js

import { adminDb } from "@/app/config/firebase-admin";
import { isValidId } from "@/app/utils/apiValidation";

export const runtime = "nodejs";

const readChatId = async (req) => {
  try {
    const body = await req.json();
    return body?.chatId;
  } catch {
    return new URL(req.url).searchParams.get("chatId");
  }
};

export async function POST(req) {
  try {
    const chatId = await readChatId(req);

    if (!isValidId(chatId, { prefix: "guest-" })) {
      return Response.json({ error: "Valid chatId is required" }, { status: 400 });
    }

    const chatRef = adminDb.collection("demochats").doc(chatId);
    const chatSnap = await chatRef.get();
    if (!chatSnap.exists) {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }

    await chatRef.set(
      {
        ended: true,
        endedAt: new Date(),
      },
      { merge: true },
    );

    return Response.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error in POST /api/demo/chat-end:", error.message);

    return Response.json(
      {
        success: false,
        error: error.message || "Failed to mark chat as ended",
      },
      { status: 500 },
    );
  }
}