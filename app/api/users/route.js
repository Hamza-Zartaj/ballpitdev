import { getAuthenticatedUser, requireAuthenticatedUser } from "@/app/utils/serverAuth";

const loadUserController = async () => (await import("../../controllers/userController")).default;

const publicUser = (user = {}) => ({
  uid: user.uid || null,
  id: user.id || null,
  name: user.name || user.displayName || "User",
  businessUrl: user.businessUrl || "",
  qualificationCriteria: user.qualificationCriteria || "",
  hasSubscription: user.hasSubscription === true,
  subscriptionStatus: user.subscriptionStatus || "none",
  personaSetting: user.personaSetting
    ? {
        name: user.personaSetting.name || "",
        enablePersona: user.personaSetting.enablePersona === true,
      }
    : null,
  isGuest: user.isGuest === true,
});

export const GET = async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  try {
    const authUser = await getAuthenticatedUser(req);
    const userController = await loadUserController();

    if (id === "all") {
      if (!authUser) {
        return Response.json({ error: "Authentication required" }, { status: 401 });
      }
      const users = await userController.getAllUsers();
      return Response.json(users.map(publicUser), { status: 200 });
    }

    if (!id) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    const user = await userController.getUser(id);
    if (authUser?.uid === id) {
      return Response.json(user, { status: 200 });
    }

    return Response.json(publicUser(user), { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 404 });
  }
};

export const POST = async (req) => {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const userData = await req.json();
    const userController = await loadUserController();
    const userId = await userController.createUser(userData, user.uid);
    return Response.json({ id: userId }, { status: 201 });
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

    const updateData = await req.json();
    const userController = await loadUserController();
    const updatedUser = await userController.updateUser(user.uid, updateData);
    return Response.json(updatedUser, { status: 200 });
  } catch (error) {
    console.error(`[API] Update error for user ${id}:`, error.message);
    return Response.json({ error: error.message }, { status: 400 });
  }
};

export const DELETE = async (req) => {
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

    const userController = await loadUserController();
    const result = await userController.deleteUser(user.uid);
    return Response.json(result, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
};
