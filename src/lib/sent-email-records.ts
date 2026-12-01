/** Delivered record logs are authoritative; queued payloads support older fallback history. */
export function sentEmailLetterIds(payload: unknown, loggedLetterIds: readonly string[]): string[] {
  if (loggedLetterIds.length) return [...new Set(loggedLetterIds)];
  if (!payload || typeof payload !== "object" || !("records" in payload) || !Array.isArray(payload.records)) return [];
  const ids: string[] = [];
  for (const record of payload.records) {
    if (record && typeof record === "object" && record.kind === "letter" && typeof record.id === "string" && record.id) {
      ids.push(record.id);
    }
  }
  return [...new Set(ids)];
}