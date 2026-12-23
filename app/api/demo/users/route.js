// app/api/demo/users/route.js

import { randomBytes } from "crypto";
import { adminDb } from "@/app/config/firebase-admin";
import { isValidId, readJsonBody } from "@/app/utils/apiValidation";

const hostHasActiveSubscription = (host = {}) =>
  host.hasSubscription === true ||
  host.subscriptionStatus === "active" ||
  host.subscriptionStatus === "trialing";

/** Starts a guest chat with a host. Public: this is what the host's link opens. */
export const POST = async (req) => {
  try {
    const { creatorId } = await readJsonBody(req, { maxBytes: 4096 });

    if (!isValidId(creatorId)) {
      return Response.json({ error: "Valid creatorId is required" }, { status: 400 });
    }

    const hosts = await adminDb.collection("users").where("uid", "==", creatorId).limit(1).get();
    if (hosts.empty) {
      return Response.json({ error: "Host not found" }, { status: 404 });
    }

    if (!hostHasActiveSubscription(hosts.docs[0].data())) {
      return Response.json({ error: "Host subscription is inactive" }, { status: 402 });
    }

    const id = `guest-${randomBytes(12).toString("hex")}`;
    const now = new Date();

    await adminDb.collection("demochats").doc(id).set({
      uid: id,
      demoId: `Guest ${id.slice(-6)}`,
      creatorId,
      unread: 0,
      lastMessage: "",
      lastMessageAuthor: "",
      lastMessageIsAI: false,
      lastMessageTime: now,
      createdAt: now,
      ended: false,
      endedAt: null,
      transcriptEmailSent: false,
      transcriptEmailSentAt: null,
    });

    return Response.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Error creating demo chat:", error.message);
    return Response.json({ error: "Failed to create demo chat" }, { status: error.status || 500 });
  }
};
