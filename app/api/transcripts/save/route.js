import { after } from "next/server";
import { isValidId, readJsonBody } from "@/app/utils/apiValidation";

export const runtime = "nodejs";
export const maxDuration = 300; // the wait after a visitor leaves

const REASONS = ["lead", "leaving", "ended"];

const getBaseUrl = (req) => {
  const configured = process.env.APP_URL || process.env.VERCEL_URL;
  if (configured) {
    return configured.startsWith("http://") || configured.startsWith("https://")
      ? configured.replace(/\/$/, "")
      : `https://${configured}`;
  }

  return new URL(req.url).origin;
};

/** Saves a guest chat and emails it to the host. See transcriptController.deliver for the rules. */
export const POST = async (req) => {
  try {
    const { chatId, reason = "ended" } = await readJsonBody(req, { maxBytes: 4096 });

    if (!isValidId(chatId, { prefix: "guest-" })) {
      return Response.json({ error: "Valid chatId is required" }, { status: 400 });
    }
    if (!REASONS.includes(reason)) {
      return Response.json({ error: "Unknown reason" }, { status: 400 });
    }

    const { default: transcriptController } = await import("@/app/controllers/transcriptController");
    const baseUrl = getBaseUrl(req);

    if (reason === "leaving") {
      after(() =>
        transcriptController.endWhenQuiet(chatId, baseUrl).catch((error) =>
          console.error(`Ending the abandoned chat ${chatId} failed:`, error.message)
        )
      );
      return Response.json({ success: true }, { status: 202 });
    }

    const { found, emailed } = await transcriptController.deliver(chatId, reason, baseUrl);
    if (!found) {
      return Response.json({ error: "Chat not found" }, { status: 404 });
    }
    return Response.json({ success: true, emailed }, { status: 200 });
  } catch (error) {
    console.error("Error in POST /api/transcripts/save:", error.message);
    return Response.json(
      { success: false, error: "Failed to save transcript" },
      { status: error.status || 500 },
    );
  }
};
