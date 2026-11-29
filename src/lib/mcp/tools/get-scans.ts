import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { fail, notAuthed } from "../records";

export default defineTool({
  name: "get_scan_references",
  title: "Get scan references",
  description: "List a record's scanned pages with labels and temporary (15-minute) viewing links to the JPEG copies. Archival TIFF masters are never linked.",
  inputSchema: { archive_id: z.string().trim().min(1).describe("The FH number, e.g. FH0014.") },
  annotations: { readOnlyHint: true, idempotentHint: false, openWorldHint: false },
  handler: async ({ archive_id }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed();
    const supabase = supabaseForUser(ctx);
    const { data: letter, error } = await supabase.from("letters").select("id, archive_id").ilike("archive_id", archive_id).maybeSingle();
    if (error) return fail(error.message);
    if (!letter) return fail(`No record found with FH number ${archive_id}.`);
    const [files, ders] = await Promise.all([
      supabase.from("digital_files").select("id, label, seq, master_mime, master_path, sort_order").eq("letter_id", letter.id).order("sort_order", { ascending: true }),
      supabase.from("file_derivatives").select("file_id, kind, status, storage_path, width, height").eq("letter_id", letter.id),
    ]);
    if (files.error) return fail(files.error.message);
    const derivs = (ders.data ?? []) as { file_id: string; kind: string; status: string; storage_path: string; width: number | null; height: number | null }[];
    const pages = [];
    for (const [i, f] of ((files.data ?? []) as Record<string, unknown>[]).entries()) {
      const jpeg = derivs.find((d) => d.file_id === f["id"] && d.kind === "jpeg" && d.status === "complete");
      const viewable = /^image\/(jpeg|png|webp)$/i.test(String(f["master_mime"] ?? ""));
      const path = jpeg?.storage_path ?? (viewable ? String(f["master_path"]) : null);
      let url: string | null = null;
      if (path) {
        const signed = await supabase.storage.from("scans").createSignedUrl(path, 900);
        url = signed.data?.signedUrl ?? null;
      }
      pages.push({
        page: i + 1,
        label: (f["label"] as string | null) || (f["seq"] ? `Page ${f["seq"]}` : `Image ${i + 1}`),
        master_format: (f["master_mime"] as string | null) ?? null,
        width: jpeg?.width ?? null,
        height: jpeg?.height ?? null,
        view_url: url,
      });
    }
    const result = { archive_id: String(letter.archive_id), page_count: pages.length, links_expire_minutes: 15, pages };
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  },
});
