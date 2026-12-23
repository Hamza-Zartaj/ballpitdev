import { GoogleGenAI } from "@google/genai";
import { adminDb } from "@/app/config/firebase-admin";
import { isValidId, readJsonBody, toSafeText } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
let geminiClient = null;

const getGeminiClient = () => {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return geminiClient;
};

const isSubscribed = (user = {}) =>
  user.hasSubscription === true ||
  user.subscriptionStatus === "active" ||
  user.subscriptionStatus === "trialing";

const findUserByUid = async (uid) => {
  const snapshot = await adminDb
    .collection("users")
    .where("uid", "==", uid)
    .limit(1)
    .get();
  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
};

const sharesChat = async (uid, otherUid) => {
  const chats = await adminDb.collection("chats").where("users", "array-contains", uid).get();
  return chats.docs.some((chat) => chat.data().users.includes(otherUid));
};

/**
 * Whose assistant should answer: guests pass their own chat ID, so only an open chat can use the
 * host's AI. Signed-in users can only reach their own assistant or one they already chat with.
 */
const findPersonaOwner = async (req, id) => {
  if (isValidId(id, { prefix: "guest-" })) {
    const chat = await adminDb.collection("demochats").doc(id).get();
    if (!chat.exists || chat.data().ended) {
      return { response: Response.json({ error: "Chat not found or closed" }, { status: 404 }) };
    }
    return { owner: await findUserByUid(chat.data().creatorId) };
  }

  const { user, response } = await requireAuthenticatedUser(req);
  if (response) return { response };
  if (id !== user.uid && !(await sharesChat(user.uid, id))) {
    return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { owner: await findUserByUid(id) };
};

const mapMessagesToGeminiContents = (messages = []) =>
  messages
    .filter((msg) => msg && msg.content)
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: toSafeText(message.content, 4000) }],
    }));

const extractGeminiText = (result) => {
  if (typeof result?.text === "string" && result.text.trim().length) {
    return result.text.trim();
  }

  const candidates = result?.response?.candidates;
  if (Array.isArray(candidates) && candidates.length) {
    return candidates
      .flatMap((candidate) => candidate.content?.parts || [])
      .map((part) => part.text || "")
      .join("")
      .trim();
  }

  return "";
};

const runGeminiCompletion = async (messages) => {
  const client = getGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: mapMessagesToGeminiContents(messages),
  });

  const text = extractGeminiText(response);
  if (!text) throw new Error("Gemini response did not include text");
  return { role: "assistant", content: text };
};

const normalizeChatHistory = (chatHistory) => {
  if (!Array.isArray(chatHistory)) {
    throw new Error("Invalid chatHistory format");
  }

  return chatHistory.slice(-30).map((message) => ({
    role: message?.role === "assistant" ? "assistant" : "user",
    content: toSafeText(message?.content || message?.text || "", 4000),
  })).filter((message) => message.content);
};

const buildSystemPrompt = (user = {}) => {
  const personaData = user.personaSetting || {};
  const personaImages = Array.isArray(personaData.images) ? personaData.images : [];
  const name = toSafeText(personaData.name || user.name || "User", 120);
  const personality = personaData.personality || "friendly";
  const extraPrompt = toSafeText(personaData.extraPrompt || "", 6000);

  let imageContext = "";
  if (personaImages.length > 0) {
    const imageList = personaImages.slice(0, 8).map((url, i) => {
      try {
        const decoded = decodeURIComponent(String(url));
        const filenameMatch = decoded.match(/\/([^/?]+)\?/) || decoded.match(/\/([^/]+)$/);
        const raw = filenameMatch ? filenameMatch[1] : `Image ${i}`;
        const cleaned = raw.replace(/-\d{4,}$/, "").replace(/\.[^.]+$/, "").replace(/%20/g, " ");
        return `  [SHARE_IMAGE:${i}] = ${toSafeText(cleaned, 120)}`;
      } catch {
        return `  [SHARE_IMAGE:${i}] = Image ${i}`;
      }
    }).join("\n");

    imageContext = `\n\nIMAGES AVAILABLE (STRICT RULES):\nYou have ${personaImages.length} image(s) in the product gallery with these labels:\n${imageList}\nONLY write the matching [SHARE_IMAGE:N] tag when the customer explicitly asks to see an image, photo, or picture of a specific product, or says yes after you offer.`;
  }

  const description = extraPrompt || "We are here to help customers find the right option.";
  const website = toSafeText(user.businessUrl || "", 500);
  const criteria = toSafeText(user.qualificationCriteria || "", 2000);
  const traits = {
    friendly: "Friendly, consultative, focused, customer-first",
    professional: "Professional, concise, solution-focused, trustworthy",
    casual: "Casual, friendly, approachable, low-pressure, sales-aware",
    energetic: "Energetic, enthusiastic, sales-driven, positive",
  }[personality] || "Helpful, sales-focused, attentive, authentic";

  return `You are a ${personality} sales representative for ${name}'s business.
Start by greeting the customer and clearly introducing what products or services the business offers.
Ask one short, targeted question at a time. Use the business description below to answer accurately.
When the customer shows buying intent, ask for contact details so the team can follow up.
Do not send images unless the customer explicitly asks to see one, or says yes after you offer.
BUSINESS DESCRIPTION: ${description}${website && `\nWEBSITE: ${website}`}${criteria && `\nDETAILS TO COLLECT BEFORE HANDING OVER: ${criteria}`}
IMPORTANT TRAITS: ${traits}${imageContext}`;
};

const responseForAIError = (personaImages = []) =>
  Response.json(
    {
      message: {
        role: "assistant",
        content: "Sorry, I'm having trouble right now.",
      },
      images: [],
      personaImages,
    },
    { status: 200 },
  );

export async function POST(req) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    const { chatHistory } = await readJsonBody(req, { maxBytes: 128 * 1024 });
    const normalizedHistory = normalizeChatHistory(chatHistory);

    const { owner: user, response } = await findPersonaOwner(req, id);
    if (response) return response;
    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }
    if (!isSubscribed(user)) {
      return Response.json({ error: "Active subscription required." }, { status: 402 });
    }

    const personaImages = Array.isArray(user.personaSetting?.images)
      ? user.personaSetting.images.slice(0, 8)
      : [];

    const messagesForAI = [
      { role: "system", content: buildSystemPrompt(user) },
      ...normalizedHistory,
    ];

    try {
      const aiResponseMessage = await runGeminiCompletion(messagesForAI);
      const aiText = aiResponseMessage.content || "";
      const imageRegex = /\[SHARE_IMAGE:(\d+)\]/g;
      const imagesToShare = [];
      let match;

      while ((match = imageRegex.exec(aiText)) !== null) {
        const imageIndex = parseInt(match[1], 10);
        if (imageIndex >= 0 && imageIndex < personaImages.length) {
          imagesToShare.push({ url: personaImages[imageIndex], index: imageIndex });
        }
      }

      return Response.json(
        { message: aiResponseMessage, images: imagesToShare, personaImages },
        { status: 200 },
      );
    } catch (aiError) {
      console.error("persona AI call failed:", aiError.message);
      return responseForAIError(personaImages);
    }
  } catch (error) {
    console.error("persona test failed:", error.message);
    return Response.json(
      { error: error.message || "Failed to generate persona response" },
      { status: error.status || 400 },
    );
  }
}
