import { auth, defineMcp } from "@lovable.dev/mcp-js";
import searchRecords from "./tools/search-records";
import searchTranscriptions from "./tools/search-transcriptions";
import getScans from "./tools/get-scans";
import archiveStats from "./tools/archive-stats";
import recentRecords from "./tools/recent-records";
import getRecord from "./tools/get-record";
import listPeople from "./tools/list-people";
import listQuotations from "./tools/list-quotations";
import listCollections from "./tools/list-collections";
import getCollection from "./tools/get-collection";

// The OAuth issuer must be the direct Supabase host; the project ref is the one
// value that survives publish unchanged and is inlined at build time.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "fharchive",
  title: "FHArchive",
  version: "0.3.0",
  instructions:
    "Read-only research tools for FHArchive (The Francis Files). Use search_archive to find records by keyword, date, sender, recipient or place; search_transcriptions for phrases in letter text; get_record for one FH record in full; get_scan_references for page images; get_archive_statistics for totals; list_recent_records for newly added items; list_people and list_quotations for the people index and quotations; list_collections and get_collection for curated collections and their records in date order. Nothing can be changed through these tools.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [searchRecords, searchTranscriptions, getRecord, getScans, archiveStats, recentRecords, listPeople, listQuotations, listCollections, getCollection],
});
