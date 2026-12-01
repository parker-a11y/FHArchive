import assert from "node:assert/strict";
import { test } from "node:test";
import { sentEmailLetterIds } from "./sent-email-records";

test("legacy delivered emails retain logged letters with no payload", () => {
  assert.deepEqual(sentEmailLetterIds(null, ["letter-191", "letter-192"]), ["letter-191", "letter-192"]);
});
test("delivered logs take precedence and deduplicate letters", () => {
  assert.deepEqual(sentEmailLetterIds({ records: [{ kind: "letter", id: "stale" }] }, ["logged", "logged"]), ["logged"]);
});
test("payload fallback includes only letter IDs without duplicates", () => {
  assert.deepEqual(sentEmailLetterIds({ records: [{ kind: "letter", id: "a" }, { kind: "source", id: "ds" }, { kind: "letter", id: "a" }, { kind: "letter" }] }, []), ["a"]);
});
test("missing or malformed membership yields no invented records", () => {
  assert.deepEqual(sentEmailLetterIds(null, []), []);
  assert.deepEqual(sentEmailLetterIds({ records: "FH0191" }, []), []);
});