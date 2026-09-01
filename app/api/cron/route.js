import { NextResponse } from "next/server";
import { adminDb } from "@/app/config/firebase-admin";
import moment from "moment";

function splitTimeString(timeStr = "10m") {
  const match = String(timeStr).match(/^(\d+)([a-zA-Z]+)$/);
  if (!match) return { number: 10, unit: "minutes" };
  return { number: parseInt(match[1], 10), unit: match[2] };
}

function isAuthorizedCron(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = req.headers.get("authorization") || "";
  const headerSecret = req.headers.get("x-cron-secret") || "";
  return authHeader === `Bearer ${secret}` || headerSecret === secret;
}

function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  return new Date(value);
}

async function getRuntimeServices() {
  const [{ getDatabase, ServerValue }, { generateAIResponse }] = await Promise.all([
    import("firebase-admin/database"),
    import("@/app/utils/gemini"),
  ]);

  return { realtimeDb: getDatabase(), serverTimestamp: ServerValue.TIMESTAMP, generateAIResponse };
}

export async function GET(req) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { realtimeDb, serverTimestamp, generateAIResponse } = await getRuntimeServices();
    const chatSnapshots = await adminDb.collection("chats").where("unread", ">", 0).get();
    const processedChats = [];

    for (const chat of chatSnapshots.docs) {
      const chatData = chat.data();
      const users = Array.isArray(chatData.users) ? chatData.users : [];
      if (!users.length) continue;

      const userSnapshots = await adminDb
        .collection("users")
        .where("uid", "in", users.slice(0, 10))
        .where("personaConfig.enablePersona", "==", true)
        .get();

      for (const user of userSnapshots.docs) {
        const userData = user.data();
        const lastMessageTime = toDate(chatData.lastMessageTime);
        if (!lastMessageTime || !userData.autoChat || !userData.persona) continue;

        const timeThreshold = new Date();
        timeThreshold.setMinutes(timeThreshold.getMinutes() - (userData.autoChatDelay || 10));

        if (lastMessageTime < timeThreshold) {
          const response = await generateAIResponse(chatData.lastMessage, userData.uid, chat.id);
          await realtimeDb.ref(`messages/${chat.id}`).push({
            text: response,
            sender: userData.uid,
            timestamp: serverTimestamp,
            isAI: true,
          });

          await chat.ref.update({
            lastMessage: response,
            lastMessageTime: new Date(),
            unread: (chatData.unread || 0) + 1,
          });
          processedChats.push(chat.id);
        }
      }
    }

    const personaSnapshot = await adminDb
      .collection("users")
      .where("personaSetting.enablePersona", "==", true)
      .get();
    const personaUsers = personaSnapshot.docs.map((item) => item.data().uid).filter(Boolean);
    const chatLists = [];

    if (personaUsers.length > 0) {
      const chats = await adminDb
        .collection("chats")
        .where("unread", ">", 0)
        .where("users", "array-contains-any", personaUsers.slice(0, 10))
        .get();

      for (const item of chats.docs) {
        try {
          const chatId = item.id;
          const chatData = item.data();
          const chatDataSnapshot = await realtimeDb
            .ref(`messages/${chatId}`)
            .orderByKey()
            .limitToLast(10)
            .get();
          const chatDataVal = chatDataSnapshot.val() || {};
          const prompt = Object.values(chatDataVal)
            .filter((message) => message.type === "text")
            .map((message) => `User: ${message.content}`)
            .join("\n");
          const personaResponse = chatData.users.filter((uid) => uid !== chatData.lastMessageAuthor)[0];

          const personaSettingSnap = await adminDb
            .collection("users")
            .where("uid", "==", personaResponse)
            .limit(1)
            .get();
          const personaSetting = personaSettingSnap.docs[0]?.data()?.personaSetting;
          const lastMessageTime = toDate(chatData.lastMessageTime);
          if (!personaSetting?.responseTimeout || !lastMessageTime) continue;

          const timeout = splitTimeString(personaSetting.responseTimeout);
          if (moment(lastMessageTime).isBefore(moment().subtract(timeout.number, timeout.unit))) {
            const aiResponse = await generateAIResponse(prompt, personaResponse);
            if (aiResponse) {
              await realtimeDb.ref(`messages/${chatId}`).push({
                content: aiResponse.response,
                type: "text",
                isAI: true,
                created_at: Date.now(),
                author: personaResponse,
              });

              if (aiResponse.image && personaSetting.shareImage && personaSetting.images?.length > 0) {
                const imageIndex = Math.floor(Math.random() * personaSetting.images.length);
                await realtimeDb.ref(`messages/${chatId}`).push({
                  content: personaSetting.images[imageIndex],
                  type: "media",
                  isAI: true,
                  created_at: Date.now(),
                  author: personaResponse,
                });
              }

              await item.ref.update({ unread: 0 });
            }
            chatLists.push({ prompt, chatId, personaResponse, aiResponse: aiResponse?.response });
          }
        } catch (error) {
          console.warn("cron chat processing skipped:", error.message);
        }
      }
    }

    return NextResponse.json({ ok: true, processed: processedChats.length, chats: chatLists });
  } catch (error) {
    console.error("Error in cron job:", error.message);
    return NextResponse.json({ ok: false, error: "Cron job failed" }, { status: 500 });
  }
}
