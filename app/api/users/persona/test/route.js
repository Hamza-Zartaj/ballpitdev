import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody, toSafeText } from "@/app/utils/apiValidation";

const GEMINI_MODEL = "gemini-2.5-flash";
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

const findDemoChat = async (id) => {
  const stripped = id.replace(/^demo-/, "");
  const demochat = await adminDb.collection("demochats").doc(stripped).get();
  if (demochat.exists) return { id: demochat.id, ...demochat.data() };

  const legacy = await adminDb.collection("demoUsers").doc(stripped).get();
  if (legacy.exists) return { id: legacy.id, ...legacy.data() };

  return null;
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
BUSINESS DESCRIPTION: ${description}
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

export const GET = async (req) => {
  const urlObj = new URL(req.url);
  const id = urlObj.searchParams.get("id");

  if (!id) {
    return Response.json({ error: "ID is required" }, { status: 400 });
  }

  if (id.startsWith("demo-guest-")) {
    const demo = await findDemoChat(id);
    return Response.json(demo?.personaSetting || { enablePersona: true, personality: "friendly", extraPrompt: "" }, { status: demo ? 200 : 404 });
  }

  const user = await findUserByUid(id);
  if (user) {
    return Response.json(user.personaSetting || {}, { status: 200 });
  }

  const demo = await findDemoChat(id);
  return Response.json(demo?.personaSetting || {}, { status: demo ? 200 : 404 });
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

    let user;
    if (id.startsWith("demo-guest-")) {
      user = await findDemoChat(id);
      if (!user) {
        return Response.json({ error: "Demo chat not found" }, { status: 404 });
      }

      if (user.creatorId) {
        const host = await findUserByUid(user.creatorId);
        if (!host || !isSubscribed(host)) {
          return Response.json({ error: "Host subscription required." }, { status: 402 });
        }
      }
    } else {
      user = await findUserByUid(id);
      if (!user) {
        user = await findDemoChat(id);
      }

      if (!user) {
        return Response.json({ error: "User not found" }, { status: 404 });
      }

      if (user.uid && !isSubscribed(user)) {
        return Response.json({ error: "Active subscription required." }, { status: 402 });
      }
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

export async function PUT(request) {
  const body = await readJsonBody(request, { maxBytes: 8192 });
  return NextResponse.json({ message: "Put received", data: body });
}

export async function DELETE() {
  return NextResponse.json({ message: "Delete received" });
}
