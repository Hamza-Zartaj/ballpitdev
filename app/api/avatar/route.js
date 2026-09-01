import { adminDb } from "@/app/config/firebase-admin";
import { readJsonBody } from "@/app/utils/apiValidation";
import { requireAuthenticatedUser, isPortfolioMode } from "@/app/utils/serverAuth";

const isSafeId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

async function getDemoChat(id) {
  const demochat = await adminDb.collection("demochats").doc(id).get();
  if (demochat.exists) return demochat.data();

  const legacy = await adminDb.collection("demoUsers").doc(id).get();
  if (legacy.exists) return legacy.data();

  const byUid = await adminDb
    .collection("demochats")
    .where("uid", "==", id)
    .limit(1)
    .get();
  if (!byUid.empty) return byUid.docs[0].data();

  return null;
}

async function getPhotoDoc(id) {
  const direct = await adminDb.collection("photos").doc(id).get();
  if (direct.exists) return direct;

  const byUid = await adminDb
    .collection("photos")
    .where("uid", "==", id)
    .limit(1)
    .get();

  return byUid.empty ? null : byUid.docs[0];
}

export const GET = async (req) => {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const isAll = url.searchParams.get("all") === "1";

    if (isPortfolioMode()) {
      const avatar = "/assets/images/temp.jfif";
      return json(isAll ? { avatars: [avatar], main: 0 } : { avatar });
    }

    if (!isSafeId(id)) {
      return json({ error: "ID is required" }, 400);
    }

    if (id.startsWith("guest-")) {
      const demoData = await getDemoChat(id);
      if (!demoData) return json({ error: "User not found" }, 404);

      const response = {
        avatar: demoData.avatar || null,
        isGuest: true,
      };

      if (demoData.creatorId) {
        const hostPhotoDoc = await getPhotoDoc(demoData.creatorId);
        const hostPhotoData = hostPhotoDoc?.data();
        const hostMainAvatar = hostPhotoData?.avatar?.[parseInt(hostPhotoData.main || 0, 10)];
        if (hostMainAvatar) response.hostAvatar = hostMainAvatar;
      }

      return json(isAll ? { avatars: [response.avatar].filter(Boolean), main: 0, ...response } : { avatar: response });
    }

    const photoDoc = await getPhotoDoc(id);
    if (!photoDoc) {
      return json(isAll ? { avatars: [], main: 0 } : { avatar: null });
    }

    const photoData = photoDoc.data();
    const avatars = Array.isArray(photoData.avatar) ? photoData.avatar : [];
    const main = Number.isInteger(Number(photoData.main)) ? Number(photoData.main) : 0;

    if (isAll) {
      return json({ avatars, main });
    }

    return json({ avatar: avatars[main] || null });
  } catch (error) {
    console.error("avatar GET failed:", error.message);
    return json({ error: "Failed to fetch avatar" }, 500);
  }
};

export const PUT = async (req) => {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (isPortfolioMode()) {
      return json({ message: "Preview avatar updated" });
    }

    if (!isSafeId(id)) {
      return json({ error: "User ID is required" }, 400);
    }

    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (id !== user.uid) {
      return json({ error: "Forbidden" }, 403);
    }

    const { main } = await readJsonBody(req, { maxBytes: 4096 });
    const mainIndex = Number(main);

    if (!Number.isInteger(mainIndex) || mainIndex < 0) {
      return json({ error: "'main' must be a non-negative integer" }, 400);
    }

    const photoDoc = await getPhotoDoc(id);
    if (!photoDoc) {
      return json({ error: "User not found" }, 404);
    }

    const avatars = photoDoc.data().avatar;
    if (!Array.isArray(avatars) || mainIndex >= avatars.length || !avatars[mainIndex]) {
      return json({ error: "Selected avatar does not exist" }, 400);
    }

    await photoDoc.ref.update({ main: mainIndex, updatedAt: new Date() });
    return json({ message: "Main field updated successfully" });
  } catch (error) {
    console.error("avatar PUT failed:", error.message);
    return json({ error: "Failed to update avatar" }, error.status || 500);
  }
};
