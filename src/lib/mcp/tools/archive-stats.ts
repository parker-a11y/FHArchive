import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";
import { fail, notAuthed } from "../records";

export default defineTool({
  name: "get_archive_statistics",
  title: "Archive statistics",
  description: "Totals for the archive: records, counts by year and type, transcription and scan coverage, and the newest FH number.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_a, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const rows: { sort_date: string | null; record_type: string | null; scan_status: string | null; has_text: boolean; archive_id: string; fh_seq: number }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("letters")
        .select("archive_id, fh_seq, sort_date, record_type, scan_status, transcription_status")
        .neq("record_type", "moved_to_gallery")
        .order("fh_seq", { ascending: true })
        .range(from, from + 999);
      if (error) return fail(error.message);
      for (const r of data ?? []) {
        const row = r as Record<string, unknown>;
        rows.push({
          archive_id: String(row["archive_id"]),
          fh_seq: Number(row["fh_seq"]),
          sort_date: (row["sort_date"] as string | null) ?? null,
          record_type: (row["record_type"] as string | null) ?? null,
          scan_status: (row["scan_status"] as string | null) ?? null,
          has_text: row["transcription_status"] !== "not_started" && row["transcription_status"] != null,
        });
      }
      if ((data ?? []).length < 1000) break;
    }
    const by_year: Record<string, number> = {};
    const by_type: Record<string, number> = {};
    let transcribed = 0, scanned = 0;
    for (const r of rows) {
      const y = r.sort_date ? r.sort_date.slice(0, 4) : "undated";
      by_year[y] = (by_year[y] ?? 0) + 1;
      const t = r.record_type ?? "unknown";
      by_type[t] = (by_type[t] ?? 0) + 1;
      if (r.has_text) transcribed++;
      if (r.scan_status && r.scan_status !== "not_scanned") scanned++;
    }
    const newest = rows.reduce<typeof rows[number] | null>((m, r) => (!m || r.fh_seq > m.fh_seq ? r : m), null);
    const stats = { total_records: rows.length, transcribed, scanned, newest_fh_number: newest?.archive_id ?? null, by_year, by_type };
    return { content: [{ type: "text", text: JSON.stringify(stats, null, 2) }], structuredContent: stats };
  },
});
