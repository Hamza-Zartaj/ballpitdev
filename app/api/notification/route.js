import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const loadNotificationController = async () =>
  (await import("../../controllers/notificationController")).default;

export const GET = async (req) => {
  const url = new URL(req.url);
  const userId = url.searchParams.get("id");

  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (!userId) {
      return Response.json({ error: "User ID is required" }, { status: 400 });
    }

    if (userId !== user.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const notificationController = await loadNotificationController();
    const notifications = await notificationController.getNotifications(user.uid);
    return Response.json(notifications, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
};

export const POST = async (req) => {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const notificationData = await req.json();
    const notificationController = await loadNotificationController();
    const notificationId = await notificationController.createNotification({
      ...notificationData,
      sender: notificationData.sender || user.uid,
    });
    return Response.json({ id: notificationId }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
};

export const PUT = async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (!id) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    if (id !== user.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const notificationController = await loadNotificationController();
    const updatedData = await notificationController.updateNotification(user.uid);
    return Response.json(updatedData, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
};
