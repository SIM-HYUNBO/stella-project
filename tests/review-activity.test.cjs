const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function load(file, dependencies = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, {
    exports, Response, Date,
    require(name) {
      if (!Object.hasOwn(dependencies, name)) throw Error("Unexpected import: " + name);
      return dependencies[name];
    },
  });
  return exports;
}

const activity = load("lib/admin-activity.ts");
const review = load("lib/review-activity.ts", { "./admin-activity": activity });
class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

test("review telemetry drops text, account data and unknown action names", () => {
  const now = Date.now();
  const [item] = review.recentReviewActions([
    { action: "aiChat", status: "received", at: now, durationMs: 330, prompt: "private", email: "private" },
    { action: "constructor", status: "completed", at: now },
    { action: "voiceOpen", status: "completed", at: now - 5000 },
  ], now, now - 1000);
  assert.deepEqual(Object.keys(item).sort(), ["action", "at", "durationMs", "status"]);
  assert.equal(review.reviewActionForRequest("/api/ai", "POST", '{"mode":"voice","messages":[]}'), "voiceAI");
  assert.equal(review.reviewActionForRequest("/api/points", "GET"), null);
  assert.equal(review.reviewActionForRequest("/api/points", "POST", '{"action":"wallet-color"}'), null);
});

test("only the designated test account can append detailed activity", async () => {
  const writes = [];
  const db = {
    collection: name => ({ doc: id => name + "/" + id }),
    runTransaction: callback => callback({
      get: async path => ({
        exists: true,
        data: () => path === "userActivity/_reviewMonitor" ? { uid: "demo", selectedAt: Date.now() - 3000 } : {},
      }),
      set: (path, data) => writes.push({ path, data }),
    }),
  };
  let uid = "ordinary";
  const route = load("app/api/activity/route.ts", {
    "firebase-admin/firestore": { FieldValue: { serverTimestamp: () => "timestamp" } },
    "next/server": { NextResponse: Response },
    "@/lib/api-user": { apiUser: async () => ({ db, uid, claims: {} }), ApiError },
    "@/lib/admin-activity": activity,
    "@/lib/review-activity": review,
  });
  const req = { json: async () => ({ action: "directChat", status: "completed", content: "private" }) };
  assert.equal((await route.POST(req)).headers.get(review.REVIEW_MONITOR_HEADER), "0");
  assert.equal(writes.length, 0);
  uid = "demo";
  assert.equal((await route.POST(req)).headers.get(review.REVIEW_MONITOR_HEADER), "1");
  assert.equal(writes[0].path, "userActivity/demo");
  assert.equal(writes[0].data.reviewActions[0].action, "directChat");
  assert.ok(!JSON.stringify(writes).includes("private"));
});

test("review activity endpoint rejects non-admins before reading activity data", async () => {
  const route = load("app/api/admin/review-activity/route.ts", {
    "firebase-admin/firestore": {},
    "next/server": { NextResponse: Response },
    "@/lib/api-user": { apiUser: async () => ({ db: {}, uid: "demo", claims: {} }), ApiError },
    "@/lib/moderation-server": { administrator: () => false },
    "@/lib/admin-activity": activity,
    "@/lib/review-activity": review,
  });
  assert.equal((await route.GET({})).status, 403);
  assert.equal((await route.POST({})).status, 403);
});
