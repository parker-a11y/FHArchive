import assert from "node:assert/strict";
import { test } from "node:test";
import { TRANSCRIPTION_PROMPT, transcribeImage } from "./transcription.server";

test("new transcription requests carry contextual apostrophe guidance and return the model text without word replacement", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env["LOVABLE_API_KEY"];
  let requested = false;
  process.env["LOVABLE_API_KEY"] = "test-only-not-a-credential";
  globalThis.fetch = async (_input, init) => {
    const payload = JSON.parse(String(init?.body));
    const instruction = payload.messages[0].content[0].text as string;
    assert.ok(instruction.startsWith(TRANSCRIPTION_PROMPT));
    assert.ok(instruction.includes("cant → can't"));
    assert.ok(instruction.includes("NOT automatic word replacements"));
    assert.ok(instruction.includes("when the intended meaning is ambiguous"));
    assert.ok(instruction.includes("Do not add possessive apostrophes"));
    requested = true;
    return new Response(JSON.stringify({
      choices: [{ message: { content: "I can't leave. Its cover is worn. We were well, though I felt ill." }, finish_reason: "stop" }],
    }), { status: 200 });
  };
  try {
    assert.equal(
      await transcribeImage("data:image/jpeg;base64,test", "Page 1"),
      "I can't leave. Its cover is worn. We were well, though I felt ill.",
    );
    assert.ok(requested);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env["LOVABLE_API_KEY"];
    else process.env["LOVABLE_API_KEY"] = originalKey;
  }
});