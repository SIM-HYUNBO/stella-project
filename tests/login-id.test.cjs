const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const ts = require("typescript");

function load(file, dependencies = {}, context = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(source, {
    exports, Response, Request, AbortSignal, Date, Buffer, encodeURIComponent,
    require: name => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name),
    ...context,
  });
  return exports;
}

const ids = load("lib/login-id.ts");
const registry = load("lib/login-id-server.ts", { "./login-id": ids });
class ApiError extends Error {
  constructor(status, message, retryAfterSeconds) {
    super(message); this.status = status; this.retryAfterSeconds = retryAfterSeconds;
  }
}

function backend({ provider, verified = { uid: "uid" } }) {
  const writes = new Map([["loginIdentity/user_one", { uid: "uid" }], ["accountPrivate/uid", { loginId: "user_one" }]]);
  const tokens = [];
  const doc = path => ({
    path, collection: name => collection(path + "/" + name),
    get: async () => ({ data: () => writes.get(path), exists: writes.has(path) }),
  });
  const collection = path => ({ doc: id => doc(path + "/" + id) });
  const db = {
    collection,
    runTransaction: fn => fn({
      getAll: (...refs) => Promise.all(refs.map(ref => ref.get())),
      set: (ref, data) => writes.set(ref.path, data),
    }),
  };
  const auth = {
    getUser: async () => ({ email: "account@example.com", providerData: [{ providerId: "password" }] }),
    verifyIdToken: async () => verified,
    createCustomToken: async uid => { tokens.push(uid); return "signed"; },
  };
  const route = load("app/api/auth/id-login/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/firebaseAdmin": () => ({ firestore: () => db, auth: () => auth }),
    "@/lib/api-user": { ApiError }, "@/lib/moderation-server": { assertAccountActive: async () => {} },
    "@/lib/login-id-server": registry, "@/lib/login-id": ids,
    "@/lib/firebase-public-key": { WAGIE_FIREBASE_WEB_KEY: "test-key" },
  }, { fetch: provider });
  return {
    tokens,
    post: body => route.POST(new Request("https://example.test/api/auth/id-login", { method: "POST", body: JSON.stringify(body) })),
  };
}

test("IDs are canonical and optional addresses reject control characters", () => {
  assert.equal(ids.normalizeLoginId(" User_One "), "user_one");
  assert.equal(ids.normalizeLoginId("user/1"), null);
  assert.equal(ids.normalizeSignupAddress(undefined), "");
  assert.equal(ids.normalizeSignupAddress("  테스트로 1 "), "테스트로 1");
  assert.equal(ids.normalizeSignupAddress("a\nb"), null);
});

test("verifies password with Firebase and never returns the registered email", async () => {
  const api = backend({ provider: async (url, params) => {
    assert.match(url, /signInWithPassword/);
    const input = JSON.parse(params.body);
    assert.equal(input.email, "account@example.com");
    assert.equal(input.password, "test-password");
    return Response.json({ idToken: "verified-token", email: input.email });
  } });
  const response = await api.post({ loginId: "User_One", password: "test-password" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { customToken: "signed" });
});

test("requires the TOTP proof before minting a token for a challenged sign-in", async () => {
  const api = backend({ verified: { uid: "uid", firebase: { sign_in_second_factor: "totp" } },
    provider: async (url, params) => {
      if (url.includes("signInWithPassword")) return Response.json({
        mfaPendingCredential: "pending", mfaInfo: [{ mfaEnrollmentId: "factor", totpInfo: {} }],
      });
      assert.match(url, /mfaSignIn:finalize/);
      return JSON.parse(params.body).totpVerificationInfo.verificationCode === "123456"
        ? Response.json({ idToken: "validated-mfa" }) : Response.json({}, { status: 400 });
    },
  });
  const start = await api.post({ loginId: "user_one", password: "test-password" });
  assert.deepEqual(await start.json(), { challenge: "pending", enrollmentId: "factor" });
  assert.deepEqual(api.tokens, []);
  const reply = { loginId: "user_one", step: "totp", challenge: "pending", enrollmentId: "factor" };
  assert.equal((await api.post({ ...reply, code: "000000" })).status, 401);
  assert.deepEqual(api.tokens, []);
  assert.equal((await api.post({ ...reply, code: "123456" })).status, 200);
  assert.deepEqual(api.tokens, ["uid"]);
});

test("rejects incorrect passwords and tokens belonging to another account", async () => {
  const badPassword = backend({ provider: async () => Response.json({ error: { message: "INVALID_LOGIN_CREDENTIALS" } }, { status: 400 }) });
  const another = backend({ verified: { uid: "other" }, provider: async () => Response.json({ idToken: "other-token" }) });
  const body = { loginId: "user_one", password: "test-password" };
  assert.equal((await badPassword.post(body)).status, 401);
  assert.equal((await another.post(body)).status, 401);
  assert.deepEqual(badPassword.tokens, []);
  assert.deepEqual(another.tokens, []);
});
