import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";
import { fail, notAuthed } from "../records";

export default defineTool({
  name: "list_collections",
  title: "List collections",
  description: "List archive collections with their IDs, descriptions and record counts.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("collections").select("id, name, description, created_at, updated_at").order("name").limit(500);
    if (error) return fail(error.message);
    const counts = new Map<string, number>();
    for (let from = 0; ; from += 1000) {
      const { data: m, error: e } = await supabase.from("collection_memberships").select("collection_id").range(from, from + 999);
      if (e) return fail(e.message);
      for (const r of m ?? []) counts.set(r.collection_id, (counts.get(r.collection_id) ?? 0) + 1);
      if (!m || m.length < 1000) break;
    }
    const collections = (data ?? []).map((c) => ({
      id: c.id, name: c.name, description: c.description ?? null,
      record_count: counts.get(c.id) ?? 0, created_at: c.created_at, updated_at: c.updated_at,
    }));
    return { content: [{ type: "text", text: JSON.stringify(collections, null, 2) }], structuredContent: { count: collections.length, collections } };
  },
});
