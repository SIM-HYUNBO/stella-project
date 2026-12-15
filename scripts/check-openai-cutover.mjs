// Block the initial production cutover if the production credential cannot generate a reply.
if (process.env.VERCEL_ENV === "production" &&
    (!process.env.VERCEL_PROJECT_NAME || process.env.VERCEL_PROJECT_NAME === "genius-mox2")) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Missing production OPENAI_API_KEY");
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: process.env.OPENAI_CHAT_MODEL || "gpt-5.4-mini",
      store: false,
      stream: true,
      reasoning: { effort: "low" },
      max_output_tokens: 500,
      tools: [{ type: "web_search" }],
      input: "검색 없이 한국어로 짧게 인사해 줘.",
    }),
  });
  let events = [];
  if (response.ok) {
    events = (await response.text()).split("\n").filter(line => line.startsWith("data: ") && line.trim() !== "data: [DONE]")
      .map(line => JSON.parse(line.slice(6)));
  }
  const completed = events.some(event => event.type === "response.completed");
  const answered = events.some(event => event.type === "response.output_text.delta" && event.delta?.trim());
  if (!completed || !answered) {
    const code = response.ok ? events.find(event => event.type === "response.failed")?.response?.error?.code
      : (await response.json().catch(() => null))?.error?.code;
    const safeCode = typeof code === "string" && /^[a-z_0-9]+$/i.test(code) ? code : "no_answer";
    throw new Error(`OpenAI production check failed (${response.status}, ${safeCode})`);
  }
  console.log("OpenAI production check passed: reply received and stream completed.");
}
