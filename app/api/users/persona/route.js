import { adminDb } from "@/app/config/firebase-admin";
import { cleanPhotos } from "@/app/lib/personaPhotos";
import { readJsonBody, toSafeText } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const findUserByUid = async (uid) => {
  const snapshot = await adminDb
    .collection("users")
    .where("uid", "==", uid)
    .limit(1)
    .get();

  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
};

const cleanPersonaSetting = (data = {}) => ({
  name: toSafeText(data.name || "", 120),
  personality: ["friendly", "professional", "casual", "energetic"].includes(data.personality)
    ? data.personality
    : "friendly",
  extraPrompt: toSafeText(data.extraPrompt || "", 6000),
  shareImage: data.shareImage === true,
  images: cleanPhotos(data.images),
});

/** The business instructions are private, so only the owner can read or change a persona. */
const findOwner = async (req) => {
  const { user, response } = await requireAuthenticatedUser(req);
  if (response) return { response };
  if (new URL(req.url).searchParams.get("id") !== user.uid) {
    return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
  }

  const owner = await findUserByUid(user.uid);
  if (!owner) return { response: Response.json({ error: "User not found" }, { status: 404 }) };
  return { owner };
};

export const GET = async (req) => {
  try {
    const { owner, response } = await findOwner(req);
    if (response) return response;

    return Response.json(cleanPersonaSetting(owner.personaSetting), { status: 200 });
  } catch (error) {
    console.error("persona GET failed:", error.message);
    return Response.json({ error: "Failed to load persona settings" }, { status: 500 });
  }
};

export const POST = async (req) => {
  try {
    const { owner, response } = await findOwner(req);
    if (response) return response;

    const personaSetting = cleanPersonaSetting(
      await readJsonBody(req, { maxBytes: 48 * 1024 }),
    );

    await adminDb.collection("users").doc(owner.id).update({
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
