/** Translate MCP sort names to the existing search_letters RPC keys. */
export function archiveSearchSort(sort?: "date" | "fh_number") {
  return sort === "fh_number" ? "archive_id" : "date";
}