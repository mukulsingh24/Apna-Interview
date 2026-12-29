import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { perUserLimit } from "../dist/src/middleware/rateLimit.js";

process.env.DATABASE_URL = "postgresql://localhost:1/test";
process.env.CLIENT_ORIGIN = "https://studio.example/";
process.env.NODE_ENV = "production";
const firebase = initializeApp({ projectId: "fixture" });
const { default: app } = await import("../dist/src/app.js");
const { adminAuth } = await import("../dist/src/config/firebaseAdmin.js");
const { default: db } = await import("../dist/src/config/prisma.js");

let server, base;
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  server.close();
  await deleteApp(firebase);
});

test("API only grants CORS to configured browser origins and marks replies private", async () => {
  for (const origin of [
    "https://studio.example",
    "https://other.example",
    "null",
  ]) {
    const response = await fetch(base + "/api/profile", {
      headers: { origin },
    });
    assert.equal(response.status, 401);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      origin === "https://studio.example" ? origin : null,
    );
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("x-powered-by"), null);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  }
});

test("malformed JSON and invalid authentication never echo or log request details", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const malformed = await fetch(base + "/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"messages":"private fixture"',
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), {
    message: "Invalid request body.",
  });
  const verify = t.mock.method(adminAuth, "verifyIdToken", async () => {
    throw Error("private fixture");
  });
  for (const authorization of ["Bearer example trailing", "Bearer example"]) {
    const response = await fetch(base + "/api/interview/history", {
      headers: { authorization },
    });
    assert.equal(response.status, 401);
    assert.doesNotMatch(await response.text(), /fixture|example/);
  }
  assert.equal(verify.mock.callCount(), 1);
  assert.equal(log.mock.callCount(), 0);
});

test("profile updates validate fields and use only the authenticated account", async (t) => {
  t.mock.method(adminAuth, "verifyIdToken", async () => ({ uid: "signed-in" }));
  const table = db.profile;
  const previous = table.upsert;
  t.after(() => {
    table.upsert = previous;
  });
  const write = (table.upsert = t.mock.fn(async ({ create }) => create));
  const save = (body) =>
    fetch(base + "/api/profile", {
      method: "PUT",
      headers: {
        authorization: "Bearer fixture",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fullName: " Candidate ", ...body }),
    });
  for (const bad of [
    { fullName: " " },
    { targetRole: {} },
    { education: "a".repeat(181) },
    { skills: [null] },
    { skills: Array(101).fill("SQL") },
  ]) {
    assert.equal((await save(bad)).status, 400);
  }
  assert.equal(write.mock.callCount(), 0);
  const ok = await save({ skills: [" SQL "], firebaseUid: "ignored" });
  assert.equal(ok.status, 200);
  const { where, create, update } = write.mock.calls[0].arguments[0];
  assert.deepEqual(where, { firebaseUid: "signed-in" });
  assert.equal(create.firebaseUid, "signed-in");
  assert.equal(update.firebaseUid, undefined);
  assert.deepEqual(update.skills, ["SQL"]);
});

test("limits isolate verified users and expire without a database write", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const limit = perUserLimit(2);
  const apply = (uid) => {
    const res = {
      status(code) {
        this.code = code;
        return this;
      },
      set(key, value) {
        this[key] = value;
      },
      json() {},
    };
    limit({ user: { uid } }, res, () => {
      res.code = 200;
    });
    return res;
  };
  assert.equal(apply("one").code, 200);
  assert.equal(apply("one").code, 200);
  const blocked = apply("one");
  assert.equal(blocked.code, 429);
  assert.equal(blocked["Retry-After"], "60");
  assert.equal(apply("two").code, 200);
  t.mock.timers.tick(60000);
  assert.equal(apply("one").code, 200);
});
