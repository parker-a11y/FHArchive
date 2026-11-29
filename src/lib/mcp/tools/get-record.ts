import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { bestTranscription, DETAIL_FIELDS, fail, notAuthed, toListJson } from "../records";

export default defineTool({
  name: "get_record",
  title: "Get record by FH number",
  description: "Fetch one archive record by FH number (e.g. FH0014) with its details, people mentioned and full transcription.",
  inputSchema: {
    archive_id: z.string().trim().min(1).describe("The FH number, e.g. FH0014."),
    include_transcription: z.boolean().optional().describe("Include the transcription text (default true)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ archive_id, include_transcription }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("letters").select(DETAIL_FIELDS).ilike("archive_id", archive_id).maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail(`No record found with FH number ${archive_id}.`);
    const r = data as Record<string, unknown>;
    const { data: ppl } = await supabase.from("letter_people").select("role, people(name)").eq("letter_id", String(r["id"]));
    const people = (ppl ?? [])
      .map((p) => {
        const row = p as { role: string | null; people: { name?: string } | null };
        return row.people?.name ? { name: row.people.name, role: row.role ?? null } : null;
      })
      .filter((p): p is { name: string; role: string | null } => p !== null);
    const record = {
      ...toListJson(r),
      date_precision: (r["date_precision"] as string | null) ?? null,
      summary_long: (r["summary_long"] as string | null) ?? null,
      period: (r["period"] as string | null) ?? null,
      has_envelope: (r["has_envelope"] as boolean | null) ?? null,
      has_enclosures: (r["has_enclosures"] as boolean | null) ?? null,
      enclosure_description: (r["enclosure_description"] as string | null) ?? null,
      postal_service: (r["postal_service"] as string | null) ?? null,
      transcription_status: (r["transcription_status"] as string | null) ?? null,
      scan_status: (r["scan_status"] as string | null) ?? null,
      page_count: (r["image_count"] as number | null) ?? null,
      added_at: (r["created_at"] as string | null) ?? null,
      people,
      ...(include_transcription === false ? {} : { transcription: bestTranscription(r) }),
    };
    return { content: [{ type: "text", text: JSON.stringify(record, null, 2) }], structuredContent: { record } };
  },
});
