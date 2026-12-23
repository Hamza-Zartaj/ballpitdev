import { adminDb } from "@/app/config/firebase-admin";
import { isValidId } from "@/app/utils/apiValidation";

export const GET = async (req) => {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!isValidId(id)) {
      return Response.json({ error: "ID is required" }, { status: 400 });
    }

    const photos = (await adminDb.collection("photos").doc(id).get()).data();
    return Response.json({ avatar: photos?.avatar?.[Number(photos.main) || 0] ?? null });
  } catch (error) {
    console.error("avatar GET failed:", error.message);
    return Response.json({ error: "Failed to fetch avatar" }, { status: 500 });
  }
};
