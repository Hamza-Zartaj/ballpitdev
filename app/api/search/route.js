import { requireAuthenticatedUser } from "@/app/utils/serverAuth";

const loadSearchController = async () =>
  (await import("../../controllers/searchController")).default;

const publicUser = (user = {}) => ({
  uid: user.uid || null,
  name: user.name || "User",
  businessUrl: user.businessUrl || "",
  qualificationCriteria: user.qualificationCriteria || "",
  hasSubscription: user.hasSubscription === true,
  personaSetting: user.personaSetting
    ? {
        name: user.personaSetting.name || "",
        enablePersona: user.personaSetting.enablePersona === true,
      }
    : null,
});

export const GET = async (req) => {
  const url = new URL(req.url);
  const key = url.searchParams.get("name") || "";

  try {
    const { response } = await requireAuthenticatedUser(req);
    if (response) return response;

    if (!key.trim()) {
      return Response.json([], { status: 200 });
    }

    const searchController = await loadSearchController();
    const search = await searchController.search(key.trim());
    return Response.json(search.map(publicUser), { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 404 });
  }
};
