export const openAIModel = () => process.env.OPENAI_CHAT_MODEL || "gpt-5.4-mini";

export function openAIResponse(input: Record<string, unknown>, signal: AbortSignal) {
  return fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: openAIModel(), store: false, reasoning: { effort: "low" }, ...input }),
    signal,
  });
}

export function wagieResponseStream(body: ReadableStream<Uint8Array>, includeSources: boolean) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const sources = new Map<string, string>();
  let pending = "";
  let finished = false;
  const frame = (data: unknown) => encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
  const delta = (text: string) => frame({ choices: [{ delta: { content: text } }] });

  function parse(line: string, controller: TransformStreamDefaultController<Uint8Array>) {
    if (finished || !line.startsWith("data:")) return;
    const raw = line.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    const event = JSON.parse(raw);
    if (event.type === "response.output_text.delta" && typeof event.delta === "string") controller.enqueue(delta(event.delta));
    if (event.type === "response.output_text.annotation.added" && includeSources) {
      const citation = event.annotation;
      if (citation?.type === "url_citation" && typeof citation.url === "string" && /^https?:\/\/[^\s()<>]+$/i.test(citation.url)) {
        sources.set(citation.url, String(citation.title || "출처").replace(/[\[\]\\<>\r\n]/g, "").trim().slice(0, 120) || "출처");
      }
    }
    if (event.type === "response.completed") {
      if (sources.size) controller.enqueue(delta(`\n\n${Array.from(sources, ([url, title]) => `- [${title}](${url})`).join("\n")}`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      finished = true;
    }
    if (["response.failed", "response.incomplete"].includes(event.type)) {
      const code = event.response?.error?.code;
      const billing = ["credit_balance_exhausted", "insufficient_quota"].includes(code);
      controller.enqueue(frame({ error: { message: billing ? "와기 AI의 OpenAI 크레딧이 부족해." : "AI 답변이 중간에 끊겼어. 다시 시도해 줘." } }));
      finished = true;
    }
  }

  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(bytes, controller) {
      const lines = (pending + decoder.decode(bytes, { stream: true })).split("\n");
      pending = lines.pop()!;
      for (const line of lines) parse(line, controller);
    },
    flush(controller) {
      parse(pending + decoder.decode(), controller);
      if (!finished) controller.enqueue(frame({ error: { message: "AI 연결이 끊겼어. 다시 시도해 줘." } }));
    },
  }));
}
