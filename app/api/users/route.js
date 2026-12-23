import { isValidId, readJsonBody, toSafeText } from "@/app/utils/apiValidation";
import { getAuthenticatedUser, requireAuthenticatedUser } from "@/app/utils/serverAuth";

const loadUserController = async () => (await import("../../controllers/userController")).default;

/** What a visitor may know about a host. */
const publicUser = (user) => ({
  uid: user.uid,
  name: user.name || "User",
  personaSetting: { name: user.personaSetting?.name || "" },
});

/**
 * Only these fields can be changed here. The subscription fields unlock paid features and the
 * email has to match the login, so neither may come from the browser.
 */
const EDITABLE_TEXT = { name: 120, phoneNumber: 40, businessUrl: 500, qualificationCriteria: 2000 };

const pickEditable = (body) => {
  const update = {};
  for (const [field, maxLength] of Object.entries(EDITABLE_TEXT)) {
    if (typeof body?.[field] === "string") update[field] = toSafeText(body[field].trim(), maxLength);
  }
  if (typeof body?.notificationstate === "boolean") update.notificationstate = body.notificationstate;
  return update;
};

export const GET = async (req) => {
  const id = new URL(req.url).searchParams.get("id");

  try {
    if (!isValidId(id)) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    const authUser = await getAuthenticatedUser(req);
    const userController = await loadUserController();
    const user = await userController.getUser(id);
    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    return Response.json(authUser?.uid === id ? user : publicUser(user), { status: 200 });
  } catch (error) {
    console.error("user GET failed:", error.message);
    return Response.json({ error: "Failed to load the user" }, { status: 500 });
  }
};

export const PUT = async (req) => {
  const id = new URL(req.url).searchParams.get("id");

  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (id !== user.uid) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const update = pickEditable(await readJsonBody(req, { maxBytes: 16 * 1024 }));
    if (update.name === "") {
      return Response.json({ error: "Name is required" }, { status: 400 });
    }

    const userController = await loadUserController();
    return Response.json(await userController.updateUser(user.uid, update), { status: 200 });
  } catch (error) {
    console.error("user PUT failed:", error.message);
    return Response.json({ error: "Failed to update the profile" }, { status: error.status || 500 });
  }
};
