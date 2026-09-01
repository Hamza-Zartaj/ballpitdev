import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody, toSafeText } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const DEFAULT_DEMO_PERSONA = {
  personality: "friendly",
  extraPrompt: "",
  name: "",
  shareImage: false,
  images: [],
};

const findUserByUid = async (uid) => {
  const snapshot = await adminDb
    .collection("users")
    .where("uid", "==", uid)
    .limit(1)
    .get();

  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
};

const readDemoPersona = async (id) => {
  const stripped = id.replace(/^demo-/, "");
  const demochat = await adminDb.collection("demochats").doc(stripped).get();
  if (demochat.exists) return demochat.data().personaSetting || DEFAULT_DEMO_PERSONA;

  const legacy = await adminDb.collection("demoUsers").doc(stripped).get();
  if (legacy.exists) return legacy.data().personaSetting || DEFAULT_DEMO_PERSONA;

  return null;
};

const cleanPersonaSetting = (data = {}) => ({
  name: toSafeText(data.name || "", 120),
  personality: ["friendly", "professional", "casual", "energetic"].includes(data.personality)
    ? data.personality
    : "friendly",
  extraPrompt: toSafeText(data.extraPrompt || "", 6000),
  shareImage: data.shareImage === true,
  images: Array.isArray(data.images)
    ? data.images.slice(0, 8).map((image) => toSafeText(image, 2000)).filter(Boolean)
    : [],
});

export const GET = async (req) => {
  try {
    const urlObj = new URL(req.url);
    const id = urlObj.searchParams.get("id");

    if (!id) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    if (id.startsWith("demo-guest-")) {
      const persona = await readDemoPersona(id);
      return Response.json(persona || DEFAULT_DEMO_PERSONA, { status: persona ? 200 : 404 });
    }

    const mainUser = await findUserByUid(id);
    if (mainUser) {
      return Response.json(mainUser.personaSetting || {}, { status: 200 });
    }

    const persona = await readDemoPersona(id);
    return Response.json(persona || {}, { status: persona ? 200 : 404 });
  } catch (error) {
    console.error("persona GET failed:", error.message);
    return Response.json({ error: "Failed to load persona settings" }, { status: 500 });
  }
};

export const POST = async (req) => {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return Response.json({ error: "Query param `id` is required" }, { status: 400 });
    }

    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (id !== user.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const personaSetting = cleanPersonaSetting(
      await readJsonBody(req, { maxBytes: 24 * 1024 }),
    );
    const userRecord = await findUserByUid(user.uid);

    if (!userRecord) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    await adminDb.collection("users").doc(userRecord.id).update({
      personaSetting,
      updatedAt: new Date(),
    });

    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("persona POST failed:", error.message);
    return Response.json(
      { error: "Failed to update persona settings" },
      { status: error.status || 500 },
    );
  }
};
