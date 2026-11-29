import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { bestTranscription, excerpt, fail, LIST_FIELDS, notAuthed, toListJson } from "../records";

export default defineTool({
  name: "search_transcriptions",
  title: "Search full transcriptions",
  description: "Search the full transcribed text of every letter for a word or phrase; returns matching records with an excerpt.",
  inputSchema: {
    phrase: z.string().trim().min(2).describe("Word or exact phrase to find in the letter text."),
    limit: z.number().int().min(1).max(50).optional().describe("Max records (default 20)."),
    offset: z.number().int().min(0).optional().describe("Skip this many results for paging."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ phrase, limit, offset }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const like = `%${phrase.replace(/[%,()*]/g, " ")}%`;
    const n = limit ?? 20;
    const from = offset ?? 0;
    const { data, error, count } = await supabase
      .from("letters")
      .select(`${LIST_FIELDS}, transcription_verified, transcription_rollup_text, transcription_raw_ai`, { count: "exact" })
      .neq("record_type", "moved_to_gallery")
      .or(`transcription_verified.ilike.${like},transcription_rollup_text.ilike.${like},transcription_raw_ai.ilike.${like}`)
      .order("sort_date", { ascending: true, nullsFirst: false })
      .range(from, from + n - 1);
    if (error) return fail(error.message);
    const records = (data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      return { ...toListJson(row), excerpt: excerpt(bestTranscription(row), phrase) };
    });
    return {
      content: [{ type: "text", text: records.length ? JSON.stringify({ total: count ?? records.length, records }, null, 2) : `No transcriptions contain "${phrase}".` }],
      structuredContent: { total: count ?? records.length, count: records.length, records },
    };
  },
});
