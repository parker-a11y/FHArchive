import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { fail, LIST_FIELDS, notAuthed, toListJson } from "../records";

type Item = { kind: string; archive_id: string | null; title: string | null; date: string | null; [k: string]: unknown };

export default defineTool({
  name: "get_collection",
  title: "Get collection",
  description: "Get one collection by UUID with all its member records (letters, photographs, digital sources) in chronological order.",
  inputSchema: { id: z.string().uuid().describe("Collection UUID from list_collections.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data: col, error } = await supabase.from("collections").select("id, name, description, created_at, updated_at").eq("id", id).maybeSingle();
    if (error) return fail(error.message);
    if (!col) return fail("Collection not found");
    const mem: { letter_id: string | null; photo_id: string | null; source_id: string | null; created_at: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: m, error: e } = await supabase.from("collection_memberships").select("letter_id, photo_id, source_id, created_at").eq("collection_id", id).range(from, from + 999);
      if (e) return fail(e.message);
      mem.push(...(m ?? []));
      if (!m || m.length < 1000) break;
    }
    const ids = (k: "letter_id" | "photo_id" | "source_id") => [...new Set(mem.map((m) => m[k]).filter((v): v is string => !!v))];
    const chunks = (a: string[]) => Array.from({ length: Math.ceil(a.length / 100) }, (_, i) => a.slice(i * 100, i * 100 + 100));
    const items: Item[] = [];
    for (const c of chunks(ids("letter_id"))) {
      const { data, error: e } = await supabase.from("letters").select(`${LIST_FIELDS}, fh_seq`).in("id", c).neq("record_type", "moved_to_gallery");
      if (e) return fail(e.message);
      for (const r of data ?? []) items.push({ kind: "letter", ...toListJson(r as Record<string, unknown>) });
    }
    for (const c of chunks(ids("photo_id"))) {
      const { data, error: e } = await supabase.from("photos").select("ph_id, caption, date_text, date_year_start, location, people").in("id", c);
      if (e) return fail(e.message);
      for (const p of data ?? []) items.push({ kind: "photo", archive_id: p.ph_id, title: p.caption, date: p.date_year_start ? String(p.date_year_start) : null, date_as_written: p.date_text, location: p.location, people: p.people });
    }
    for (const c of chunks(ids("source_id"))) {
      const { data, error: e } = await supabase.from("digital_sources").select("ds_id, title, source_type, creator, normalized_date, original_date, description").in("id", c);
      if (e) return fail(e.message);
      for (const d of data ?? []) items.push({ kind: "digital_source", archive_id: d.ds_id, title: d.title, date: d.normalized_date, date_as_written: d.original_date, source_type: d.source_type, creator: d.creator, description: d.description });
    }
    items.sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || String(a.archive_id).localeCompare(String(b.archive_id)));
    const records = items.map((r, i) => ({ ...r, position: i + 1 }));
    const collection = { id: col.id, name: col.name, description: col.description ?? null, record_count: records.length, created_at: col.created_at, updated_at: col.updated_at };
    return { content: [{ type: "text", text: JSON.stringify({ collection, records }, null, 2) }], structuredContent: { collection, records } };
  },
});
