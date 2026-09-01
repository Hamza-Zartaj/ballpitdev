import { adminDb } from "@/app/config/firebase-admin";
import { getAuthenticatedUser } from "@/app/utils/serverAuth";
import { isValidId, readJsonBody } from "@/app/utils/apiValidation";

const loadChatController = async () => (await import("../../controllers/chatController")).default;
const loadDemoChatController = async () => (await import("@/app/controllers/demoChatController")).default;
const loadDemoUserController = async () => (await import("@/app/controllers/demoUserController")).default;

export const GET = async (req) => {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!isValidId(id)) {
      return Response.json({ error: "Valid chat id is required" }, { status: 400 });
    }

    if (id.startsWith("guest-")) {
      const [demoChatController, demoUserController] = await Promise.all([
        loadDemoChatController(),
        loadDemoUserController(),
      ]);
      const rtdbMeta = (await demoChatController.getChat(id)) || {};
      const fsSnap = await adminDb.collection("demochats").doc(id).get();
      const fsMeta = fsSnap.exists ? fsSnap.data() : {};
      const du = await demoUserController.getDemoUser(id);

      const fakeChat = {
        id,
        users: [id, du.creatorId],
        lastMessageTime: rtdbMeta.lastMessage?.timestamp ?? fsMeta.lastMessageTime ?? null,
        lastMessageAuthor: rtdbMeta.lastMessage?.author ?? fsMeta.lastMessageAuthor ?? null,
        unread: fsMeta.unread ?? 0,
      };

      return Response.json(fakeChat, { status: 200 });
    }

    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }

    const chatController = await loadChatController();
    const chat = await chatController.getChat(id);
    if (!chat || !Array.isArray(chat.users) || !chat.users.includes(authUser.uid)) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    return Response.json(chat, { status: 200 });
  } catch (e) {
    console.error("Error in GET /api/chat:", e.message);
    return Response.json({ error: e.message }, { status: 400 });
  }
};

export const POST = async (req) => {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }

    const chatData = await readJsonBody(req, { maxBytes: 32 * 1024 });
    if (chatData.creator !== authUser.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const chatController = await loadChatController();
    const chatId = await chatController.createchat(chatData);
    return Response.json({ id: chatId }, { status: 201 });
  } catch (error) {
    console.error("Error in POST /api/chat:", error.message);
    return Response.json({ error: error.message }, { status: 400 });
  }
};
