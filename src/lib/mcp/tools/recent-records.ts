import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { fail, LIST_FIELDS, notAuthed, toListJson } from "../records";

export default defineTool({
  name: "list_recent_records",
  title: "Recently added records",
  description: "List the most recently added archive records, newest first, so newly catalogued correspondence is available immediately.",
  inputSchema: { limit: z.number().int().min(1).max(50).optional().describe("Max records (default 20).") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("letters")
      .select(`${LIST_FIELDS}, created_at`)
      .neq("record_type", "moved_to_gallery")
      .order("fh_seq", { ascending: false })
      .limit(limit ?? 20);
    if (error) return fail(error.message);
    const records = (data ?? []).map((r) => ({ ...toListJson(r as Record<string, unknown>), added_at: String((r as Record<string, unknown>)["created_at"] ?? "") }));
    return { content: [{ type: "text", text: JSON.stringify(records, null, 2) }], structuredContent: { count: records.length, records } };
  },
});
