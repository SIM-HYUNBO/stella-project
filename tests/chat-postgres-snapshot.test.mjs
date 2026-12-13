import assert from "node:assert/strict";
import test from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { importSnapshot, messageRecord, roomRecord } from "../scripts/import-chat-postgres.mjs";

const time = new Timestamp(1760000000, 123456789);
const record = (id, data, ref) => ({ id, data: () => data, ref });

test("keeps original IDs, nested attachment data, membership and read receipts", () => {
  assert.deepEqual(roomRecord(record("same-id", { members: ["가", "나"], topic: "캘린더" })), {
    firestore_id: "same-id", members: ["가", "나"], payload: { members: ["가", "나"], topic: "캘린더" },
  });
  const data = { from: "가", readBy: ["나", "가"], createdAt: time, images: ["https://example.invalid/photo"], audioSeconds: 12n };
  assert.deepEqual(messageRecord(record("msg-id", data)), {
    firestore_id: "msg-id", from_nickname: "가", created_seconds: time.seconds, created_nanos: time.nanoseconds,
    read_by: ["나", "가"],
    payload: { ...data, createdAt: { $wagieFirestore: "timestamp", seconds: time.seconds, nanos: time.nanoseconds },
      audioSeconds: { $wagieFirestore: "integer", value: "12" } },
  });
  assert.deepEqual(messageRecord(record("legacy", { content: "old" })).read_by, []);
  assert.throws(() => messageRecord(record("invalid", { readBy: true })), /readBy/);
});

function fixture(verifiedMessageCount = "2") {
  const log = [];
  const client = {
    async query(sql, params) {
      log.push([sql, params]);
      if (sql.includes("SELECT id, room_count")) return { rowCount: 0 };
      if (sql.includes("SELECT count(*)")) return { rows: [{ rooms: "2", messages: verifiedMessageCount }] };
      return { rowCount: 1 };
    },
  };
  const db = {
    async runTransaction(fn, options) {
      assert.deepEqual(options, { readOnly: true, readTime: time });
      return fn({ get: query => ({ docs: query.docs, empty: !query.docs.length, size: query.docs.length }) });
    },
    collection(path) {
      const docs = [record("same-room-id", { members: ["가", "나"] }, {
        collection: name => {
          assert.equal(name, "messages");
          return query([record("same-message-id", { from: "가", createdAt: time, readBy: path === "group_rooms" ? ["가", "나"] : ["가"] })]);
        },
      })];
      return query(docs);
    },
  };
  function query(docs) {
    return { docs, orderBy: () => ({ limit: () => ({ docs }) }) };
  }
  return { log, options: { client, db, projectId: "fixture", readTime: time, schema: "TEST SCHEMA" } };
}

test("imports group and meeting snapshots atomically without mixing matching IDs", async () => {
  const { log, options } = fixture();
  const result = await importSnapshot(options);
  assert.equal(result.room_count, 2);
  assert.equal(result.message_count, 2);
  const rows = log.filter(([sql]) => sql.includes("INSERT INTO wagie_chat_migration.messages"));
  assert.deepEqual(rows.map(([, params]) => params[1]), ["group", "meeting"]);
  assert.deepEqual(rows.map(([, params]) => JSON.parse(params[3])[0].read_by), [["가", "나"], ["가"]]);
  assert.equal(log.at(-1)[0], "COMMIT");
});

test("rolls back the migration if counts do not match", async () => {
  const { log, options } = fixture("1");
  await assert.rejects(() => importSnapshot(options), /totals did not match/);
  assert.equal(log.at(-1)[0], "ROLLBACK");
  assert.ok(!log.some(([sql]) => sql === "COMMIT"));
});
