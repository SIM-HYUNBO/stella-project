import { test } from "node:test";
import assert from "node:assert/strict";
import { wagieResponseStream } from "../lib/openai-responses.ts";
import { readAIStream } from "../lib/ai-stream.ts";

function stream(...events) {
  const bytes = new TextEncoder().encode(events.map(event => `event: ${event.type}\r\ndata: ${JSON.stringify(event)}\r\n\r\n`).join(""));
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 3) controller.enqueue(bytes.slice(i, i + 3));
      controller.close();
    },
  });
}

test("delivers split Korean text and verified citations to the existing Wagie stream reader", async () => {
  const body = stream({ type: "response.output_text.delta", delta: "안녕하세요" },
    { type: "response.output_text.annotation.added", annotation: { type: "url_citation", title: "문서", url: "https://example.com/source" } },
    { type: "response.completed" });
  const chunks = [];
  const answer = await readAIStream(wagieResponseStream(body, true), text => chunks.push(text));
  assert.equal(chunks[0], "안녕하세요");
  assert.equal(answer, "안녕하세요\n\n- [문서](https://example.com/source)");
});

test("reports a billing failure during SSE instead of accepting a partial answer", async () => {
  const body = stream({ type: "response.output_text.delta", delta: "partial" }, { type: "error" },
    { type: "response.failed", response: { error: { code: "credit_balance_exhausted" } } });
  await assert.rejects(readAIStream(wagieResponseStream(body, false), () => {}), /크레딧이 부족/);
});

test("rejects a stream without a completed response", async () => {
  const body = stream({ type: "response.output_text.delta", delta: "partial" });
  await assert.rejects(readAIStream(wagieResponseStream(body, false), () => {}), /연결이 끊겼어/);
});
