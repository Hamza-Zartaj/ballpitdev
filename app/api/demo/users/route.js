// app/api/demo/users/route.js

import { randomBytes } from "crypto";
import { adminDb } from "@/app/config/firebase-admin";
import { getAuthenticatedUser } from "@/app/utils/serverAuth";
import { isValidId } from "@/app/utils/apiValidation";

const publicDemoChat = (chat = {}) => ({
  uid: chat.uid || null,
  name: chat.name || "Demo User",
  avatar: chat.avatar || null,
  creatorId: chat.creatorId || null,
  ended: chat.ended === true,
  createdAt: chat.createdAt || null,
});

const findUserByUid = async (uid) => {
  const snap = await adminDb
    .collection("users")
    .where("uid", "==", uid)
    .limit(1)
    .get();

  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
};

const getMainAvatar = async (uid) => {
  const photoDoc = await adminDb.collection("photos").doc(uid).get();
  if (!photoDoc.exists) return null;
  const data = photoDoc.data();
  return data?.avatar?.[Number.parseInt(data.main || 0, 10)] || null;
};

const generateDemoId = () => `guest-${randomBytes(12).toString("hex")}`;

const hostHasActiveSubscription = (host = {}) =>
  host.hasSubscription === true ||
  host.subscriptionStatus === "active" ||
  host.subscriptionStatus === "trialing";

export const GET = async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  try {
    const authUser = await getAuthenticatedUser(req);

    if (id === "all") {
      if (!authUser) {
        return Response.json({ error: "Authentication required" }, { status: 401 });
      }

      const snap = await adminDb
        .collection("demochats")
        .where("creatorId", "==", authUser.uid)
        .get();

      return Response.json(
        snap.docs.map((doc) => publicDemoChat({ id: doc.id, ...doc.data() })),
        { status: 200 },
      );
    }

    if (!isValidId(id, { prefix: "guest-" })) {
      return Response.json({ error: "Valid guest id is required" }, { status: 400 });
    }

    const doc = await adminDb.collection("demochats").doc(id).get();
    if (!doc.exists) {
      return Response.json({ error: "Demo chat not found" }, { status: 404 });
    }

    return Response.json(publicDemoChat(doc.data()), { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
};

export const POST = async (req) => {
  try {
    const body = await req.json();
    const creatorId = body?.creatorId || body?.host;

    if (!isValidId(creatorId)) {
      return Response.json({ error: "Valid creatorId is required" }, { status: 400 });
    }

    const host = await findUserByUid(creatorId);
    if (!host) {
      return Response.json({ error: "Host not found" }, { status: 404 });
    }

    if (!hostHasActiveSubscription(host)) {
      return Response.json({ error: "Host subscription is inactive" }, { status: 402 });
    }

    const demoId = generateDemoId();
    const avatar = await getMainAvatar(creatorId);
    const now = new Date();

    await adminDb.collection("demochats").doc(demoId).set({
      uid: demoId,
      name: host.name || "Demo User",
      demoId: `Guest ${demoId.slice(-6)}`,
      ...(avatar && { avatar }),
      creatorId,
      personaSetting: host.personaSetting || {},
      unread: 0,
      lastMessage: "",
      lastMessageAuthor: "",
      lastMessageTime: now,
      createdAt: now,
      ended: false,
      endedAt: null,
      transcriptEmailSent: false,
      transcriptEmailSentAt: null,
    });

    return Response.json({ id: demoId }, { status: 201 });
  } catch (error) {
    console.error("Error creating demo chat:", error.message);
    return Response.json({ error: "Failed to create demo chat" }, { status: 400 });
  }
};

export const PUT = async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }

    if (!isValidId(id, { prefix: "guest-" })) {
      return Response.json({ error: "Valid guest id is required" }, { status: 400 });
    }

    const ref = adminDb.collection("demochats").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return Response.json({ error: "Demo chat not found" }, { status: 404 });
    }

    if (snap.data().creatorId !== authUser.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const allowed = {};
    if (typeof body.name === "string") allowed.name = body.name.slice(0, 120);
    if (typeof body.avatar === "string") allowed.avatar = body.avatar;
    if (typeof body.ended === "boolean") allowed.ended = body.ended;
    allowed.updatedAt = new Date();

    await ref.set(allowed, { merge: true });
    return Response.json({ id, ...allowed }, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
};

export const DELETE = async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }

    if (!isValidId(id, { prefix: "guest-" })) {
      return Response.json({ error: "Valid guest id is required" }, { status: 400 });
    }

    const ref = adminDb.collection("demochats").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return Response.json({ error: "Demo chat not found" }, { status: 404 });
    }

    if (snap.data().creatorId !== authUser.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    await ref.delete();
    return Response.json({ message: "Demo chat deleted successfully" }, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
};