// Shared, read-only record shaping for FHArchive MCP tools.
// Only catalog fields meant for research are returned; internal notes,
// storage paths and admin fields are never exposed.
export const PUBLIC_BASE = "https://fharchive.com/record/";

export const LIST_FIELDS =
  "id, archive_id, title, record_type, subtype, author, recipient, origin, destination, date_as_written, normalized_date, sort_date, summary_short";

export const DETAIL_FIELDS = `${LIST_FIELDS}, date_precision, date_end, summary_long, period, has_envelope, has_enclosures, enclosure_description, postal_service, transcription_status, scan_status, image_count, transcription_verified, transcription_rollup_text, transcription_raw_ai, created_at, updated_at`;

type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

export function bestTranscription(r: Row): string {
  return s(r["transcription_verified"]) ?? s(r["transcription_rollup_text"]) ?? s(r["transcription_raw_ai"]) ?? "";
}

export function toListJson(r: Row) {
  const id = String(r["archive_id"] ?? "");
  return {
    archive_id: id,
    title: s(r["title"]),
    record_type: s(r["record_type"]),
    subtype: s(r["subtype"]),
    from: s(r["author"]),
    to: s(r["recipient"]),
    mailing_origin: s(r["origin"]),
    mailing_destination: s(r["destination"]),
    date_as_written: s(r["date_as_written"]),
    date: s(r["normalized_date"]) ?? s(r["sort_date"]),
    summary: s(r["summary_short"]),
    public_link: id ? `${PUBLIC_BASE}${id}` : null,
    transcription_link: id ? `${PUBLIC_BASE}${id}/transcription` : null,
  };
}

export function excerpt(text: string, term: string, radius = 160): string {
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return text.slice(0, radius * 2);
  const start = Math.max(0, i - radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, i + term.length + radius)}${i + term.length + radius < text.length ? "…" : ""}`;
}

export const fail = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true });
export const notAuthed = () => fail("Not authenticated");
