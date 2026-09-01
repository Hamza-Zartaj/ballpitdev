import { requireAuthenticatedUser } from "@/app/utils/serverAuth";
import { readJsonBody } from "@/app/utils/apiValidation";

export const runtime = "nodejs";

export const POST = async (req) => {
  try {
    const { user, response } = await requireAuthenticatedUser(req);
    if (response) return response;

    const body = await readJsonBody(req, { maxBytes: 1024 * 1024 });
    const { transcriptData } = body;

    if (!transcriptData) {
      return Response.json(
        { success: false, error: "transcriptData is required" },
        { status: 400 },
      );
    }

    const metadata = transcriptData.metadata || {};
    const participantIds = [
      transcriptData.participants?.host,
      transcriptData.participants?.guest,
      metadata.hostId,
      metadata.guestId,
    ].filter(Boolean);

    if (!participantIds.includes(user.uid)) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const [{ sendToGoogleSheets }, { default: enrichTranscriptWithContacts }] = await Promise.all([
      import("@/app/services/spreadsheetService"),
      import("@/app/utils/contactEnrichment"),
    ]);

    const enrichedTranscriptData = await enrichTranscriptWithContacts(transcriptData);
    const result = await sendToGoogleSheets(enrichedTranscriptData);

    return Response.json(
      {
        success: true,
        message: "Data sent to Google Sheets successfully",
        result,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error in POST /api/spreadsheet/send:", error.message);
    return Response.json(
      {
        success: false,
        error: error.message || "Failed to send data to Google Sheets",
      },
      { status: error.status || 500 },
    );
  }
};
