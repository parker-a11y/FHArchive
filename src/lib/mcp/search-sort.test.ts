import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveSearchSort } from "./search-sort";

test("default and explicit date searches use the chronological RPC key", () => {
  assert.equal(archiveSearchSort(), "date");
  assert.equal(archiveSearchSort("date"), "date");
});
test("FH number searches use the archive ID RPC key", () => {
  assert.equal(archiveSearchSort("fh_number"), "archive_id");
});