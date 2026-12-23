import "server-only";

import { adminAuth, adminDb, adminRtdb } from "../config/firebase-admin";

const findByUid = async (uid) => {
  const snapshot = await adminDb.collection("users").where("uid", "==", uid).limit(1).get();
  return snapshot.empty ? null : snapshot.docs[0];
};

const userController = {
  createUser: async (userData, uid) => {
    const now = new Date();
    const user = await adminDb.collection("users").add({
      personaSetting: {},
      subscriptionStatus: "none",
      hasSubscription: false,
      stripeCustomerId: null,
      subscriptionId: null,
      ...userData,
      uid,
      createdAt: now,
      updatedAt: now,
    });
    return user.id;
  },

  getUser: async (uid) => {
    const user = await findByUid(uid);
    return user && { id: user.id, ...user.data() };
  },

  updateUser: async (uid, updateData) => {
    const user = await findByUid(uid);
    if (!user) throw new Error("User not found");
    await user.ref.update({ ...updateData, updatedAt: new Date() });
    return updateData;
  },

  /** Removes the user's data first and the login last, so a failed attempt can be repeated. */
  deleteUser: async (uid) => {
    const [users, chats, transcripts] = await Promise.all([
      adminDb.collection("users").where("uid", "==", uid).get(),
      adminDb.collection("demochats").where("creatorId", "==", uid).get(),
      adminDb.collection("chatTranscripts").where("metadata.hostId", "==", uid).get(),
    ]);

    await Promise.all([
      ...chats.docs.flatMap(({ id }) => [
        adminRtdb.ref(`demoMessages/${id}`).remove(),
        adminRtdb.ref(`demoTyping/${id}`).remove(),
      ]),
      ...transcripts.docs.map((doc) => doc.ref.delete()),
      adminDb.collection("photos").doc(uid).delete(),
    ]);
    await Promise.all([...chats.docs, ...users.docs].map((doc) => doc.ref.delete()));

    await adminAuth.deleteUser(uid).catch((error) => {
      if (error.code !== "auth/user-not-found") throw error;
    });
  },
};

export default userController;
