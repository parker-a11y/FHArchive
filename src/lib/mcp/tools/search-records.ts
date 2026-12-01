import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { fail, notAuthed, toListJson } from "../records";
import { archiveSearchSort } from "../search-sort";

export default defineTool({
  name: "search_archive",
  title: "Search the archive",
  description:
    "Search all FH archive correspondence by keyword and filter by date range, sender, recipient, place, record type or person. Results are in date order.",
  inputSchema: {
    query: z.string().trim().optional().describe("Free-text search (names, places, phrases, FH numbers)."),
    date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Earliest date, YYYY-MM-DD."),
    date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Latest date, YYYY-MM-DD."),
    sender: z.string().trim().optional().describe("Sender (From) name filter."),
    recipient: z.string().trim().optional().describe("Recipient (To) name filter."),
    place: z.string().trim().optional().describe("Mailing origin or destination filter."),
    record_type: z.string().trim().optional().describe("Record type, e.g. letter, postcard, telegram."),
    person_id: z.string().uuid().optional().describe("Person ID from list_people; records mentioning them."),
    sort: z.enum(["date", "fh_number"]).optional().describe("Sort order (default date)."),
    limit: z.number().int().min(1).max(50).optional().describe("Max records (default 20)."),
    offset: z.number().int().min(0).optional().describe("Skip this many results for paging."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (a, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.rpc("search_letters" as never, {
      p_q: a.query || null,
      p_date_from: a.date_from ?? null,
      p_date_to: a.date_to ?? null,
      p_author: a.sender || null,
      p_recipient: a.recipient || null,
      p_place: a.place || null,
      p_type: a.record_type || null,
      p_person: a.person_id ?? null,
      p_sort: archiveSearchSort(a.sort),
      p_dir: "asc",
      p_limit: a.limit ?? 20,
      p_offset: a.offset ?? 0,
    } as never);
    if (error) return fail(error.message);
    const rows = (data ?? []) as { total_count: number; letter: Record<string, unknown> }[];
    const total = rows.length ? Number(rows[0].total_count) : 0;
    const records = rows.map((r) => toListJson(r.letter));
    return {
      content: [{ type: "text", text: records.length ? JSON.stringify({ total, records }, null, 2) : "No records matched." }],
      structuredContent: { total, count: records.length, records },
    };
  },
});
