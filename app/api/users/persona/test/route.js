import { GoogleGenAI } from "@google/genai";
import { adminDb } from "@/app/config/firebase-admin";
import { sharedPhotos, splitReply } from "@/app/lib/personaPhotos";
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

/**
 * Whose assistant should answer: guests pass their own chat ID, so only an open chat can use the
 * host's AI. Hosts must be signed in and can only test their own assistant.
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
  if (id !== user.uid) {
    return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { owner: await findUserByUid(id) };
};

const toGeminiContents = (messages) => {
  const contents = messages.map(({ role, content }) => ({
    role: role === "assistant" ? "model" : "user",
    parts: [{ text: content }],
  }));
  // A guest chat opens with the assistant's greeting, but Gemini expects the user to speak first.
  if (contents[0]?.role === "model") contents.unshift({ role: "user", parts: [{ text: "Hello" }] });
  return contents;
};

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

const runGeminiCompletion = async (systemInstruction, messages) => {
  const client = getGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: toGeminiContents(messages),
    config: { systemInstruction },
  });

  const text = extractGeminiText(response);
  if (!text) throw new Error("Gemini response did not include text");
  return text;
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

const describePhotos = (photos) => {
  if (!photos.length) return "\nYou have no photos to send. If someone asks for one, say so.";
  const list = photos.map(({ name, type }, i) => `  [SHARE_IMAGE:${i}] = ${name || `Unnamed ${type}`} (${type})`);
  return `\n\nPHOTOS AND VIDEOS YOU CAN SEND:\n${list.join("\n")}
To send one, write its [SHARE_IMAGE:N] tag. Only do that when the customer asks to see it, or says yes after you offer.`;
};

const buildSystemPrompt = (user, photos) => {
  const personaData = user.personaSetting || {};
  const business = toSafeText(user.name || "this business", 120);
  const assistant = toSafeText(personaData.name || `${business}'s assistant`, 120);
  const personality = personaData.personality || "friendly";
  const extraPrompt = toSafeText(personaData.extraPrompt || "", 6000);

  const description = extraPrompt || "We are here to help customers find the right option.";
  const website = toSafeText(user.businessUrl || "", 500);
  const criteria = toSafeText(user.qualificationCriteria || "", 2000);
  const traits = {
    friendly: "Friendly, consultative, focused, customer-first",
    professional: "Professional, concise, solution-focused, trustworthy",
    casual: "Casual, friendly, approachable, low-pressure, sales-aware",
    energetic: "Energetic, enthusiastic, sales-driven, positive",
  }[personality] || "Helpful, sales-focused, attentive, authentic";

  return `You are ${assistant}, a ${personality} sales assistant for ${business}.
If the chat is just starting, greet the customer and clearly introduce what products or services the business offers.
Ask one short, targeted question at a time. Use the business description below to answer accurately.
When the customer shows buying intent, ask for contact details so the team can follow up.
BUSINESS DESCRIPTION: ${description}${website && `\nWEBSITE: ${website}`}${criteria && `\nDETAILS TO COLLECT BEFORE HANDING OVER: ${criteria}`}
IMPORTANT TRAITS: ${traits}${describePhotos(photos)}`;
};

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

    const photos = sharedPhotos(user.personaSetting);

    try {
      const text = await runGeminiCompletion(buildSystemPrompt(user, photos), normalizedHistory);
      const { content, images } = splitReply(text, photos);
      return Response.json({ message: { role: "assistant", content }, images }, { status: 200 });
    } catch (aiError) {
      console.error("persona AI call failed:", aiError.message);
      return Response.json(
        { message: { role: "assistant", content: "Sorry, I'm having trouble right now." }, images: [] },
        { status: 200 },
      );
    }
  } catch (error) {
    console.error("persona test failed:", error.message);
    return Response.json(
      { error: error.message || "Failed to generate persona response" },
      { status: error.status || 400 },
    );
  }
}
