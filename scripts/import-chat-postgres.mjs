import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { DocumentReference, FieldPath, Firestore, GeoPoint, Timestamp } from "firebase-admin/firestore";
import pg from "pg";

const pageSize = 250;
const paths = { group: "group_rooms", meeting: "meeting_rooms" };
const typeKey = "$wagieFirestore";
class ImportError extends Error {}

export function encodeFirestore(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    return Number.isFinite(value) && !Object.is(value, -0)
      ? value
      : { [typeKey]: "double", value: Object.is(value, -0) ? "-0" : String(value) };
  }
  if (typeof value === "bigint") return { [typeKey]: "integer", value: String(value) };
  if (value instanceof Timestamp) return { [typeKey]: "timestamp", seconds: value.seconds, nanos: value.nanoseconds };
  if (value instanceof GeoPoint) return { [typeKey]: "point", latitude: value.latitude, longitude: value.longitude };
  if (value instanceof DocumentReference) return { [typeKey]: "reference", path: value.path };
  if (value instanceof Uint8Array) return { [typeKey]: "bytes", base64: Buffer.from(value).toString("base64") };
  if (Array.isArray(value)) return value.map(encodeFirestore);
  if (value && [null, Object.prototype].includes(Object.getPrototypeOf(value))) {
    const map = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeFirestore(item)]));
    return Object.hasOwn(value, typeKey) ? { [typeKey]: "map", value: map } : map;
  }
  throw new Error("Unsupported Firestore field type. Import stopped without committing a partial snapshot.");
}

function names(value, field) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(name => typeof name !== "string")) {
    throw new Error(`Unexpected Firestore ${field} value. Import stopped without changing read state.`);
  }
  return value;
}

export function roomRecord(document) {
  const data = document.data();
  return { firestore_id: document.id, members: names(data.members, "members"), payload: encodeFirestore(data) };
}

export function messageRecord(document) {
  const data = document.data();
  const createdAt = data.createdAt instanceof Timestamp ? data.createdAt : null;
  return {
    firestore_id: document.id,
    from_nickname: typeof data.from === "string" ? data.from : null,
    created_seconds: createdAt?.seconds ?? null,
    created_nanos: createdAt?.nanoseconds ?? null,
    read_by: names(data.readBy, "readBy"),
    payload: encodeFirestore(data),
  };
}

async function* documentPages(db, collection, readTime) {
  const ordered = collection.orderBy(FieldPath.documentId()).limit(pageSize);
  let cursor;
  while (true) {
    const query = cursor ? ordered.startAfter(cursor) : ordered;
    const page = await db.runTransaction(tx => tx.get(query), { readOnly: true, readTime });
    if (page.empty) return;
    yield page.docs;
    if (page.size < pageSize) return;
    cursor = page.docs.at(-1).id;
  }
}

async function writeRooms(client, snapshotId, kind, rooms) {
  await client.query(`
    INSERT INTO wagie_chat_migration.rooms (snapshot_id, kind, firestore_id, members, payload)
    SELECT $1, $2, firestore_id, members, payload
    FROM jsonb_to_recordset($3::jsonb) AS item(firestore_id text, members text[], payload jsonb)
  `, [snapshotId, kind, JSON.stringify(rooms)]);
}

async function writeMessages(client, snapshotId, kind, roomId, messages) {
  await client.query(`
    INSERT INTO wagie_chat_migration.messages
      (snapshot_id, kind, room_id, firestore_id, from_nickname, created_seconds, created_nanos, read_by, payload)
    SELECT $1, $2, $3, firestore_id, from_nickname, created_seconds, created_nanos, read_by, payload
    FROM jsonb_to_recordset($4::jsonb) AS item(firestore_id text, from_nickname text, created_seconds bigint,
      created_nanos integer, read_by text[], payload jsonb)
  `, [snapshotId, kind, roomId, JSON.stringify(messages)]);
}

export async function importSnapshot({ client, db, projectId, readTime, schema }) {
  const snapshotId = randomUUID();
  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(664253103)");
    await client.query(schema);
    const key = [projectId, readTime.seconds, readTime.nanoseconds];
    const existing = await client.query(`
      SELECT id, room_count, message_count FROM wagie_chat_migration.snapshots
      WHERE source_project = $1 AND read_seconds = $2 AND read_nanos = $3
    `, key);
    if (existing.rowCount) {
      await client.query("COMMIT");
      return existing.rows[0];
    }

    await client.query(`
      INSERT INTO wagie_chat_migration.snapshots
        (id, source_project, read_seconds, read_nanos, room_count, message_count)
      VALUES ($1, $2, $3, $4, 0, 0)
    `, [snapshotId, ...key]);

    let roomCount = 0;
    let messageCount = 0;
    for (const [kind, path] of Object.entries(paths)) {
      for await (const rooms of documentPages(db, db.collection(path), readTime)) {
        await writeRooms(client, snapshotId, kind, rooms.map(roomRecord));
        roomCount += rooms.length;
        for (const room of rooms) {
          for await (const messages of documentPages(db, room.ref.collection("messages"), readTime)) {
            await writeMessages(client, snapshotId, kind, room.id, messages.map(messageRecord));
            messageCount += messages.length;
          }
        }
      }
    }
    const counts = await client.query(`
      SELECT
        (SELECT count(*) FROM wagie_chat_migration.rooms WHERE snapshot_id = $1) AS rooms,
        (SELECT count(*) FROM wagie_chat_migration.messages WHERE snapshot_id = $1) AS messages
    `, [snapshotId]);
    if (BigInt(counts.rows[0].rooms) !== BigInt(roomCount) || BigInt(counts.rows[0].messages) !== BigInt(messageCount)) {
      throw new Error("PostgreSQL totals did not match the Firestore snapshot.");
    }
    await client.query(`
      UPDATE wagie_chat_migration.snapshots SET room_count = $2, message_count = $3 WHERE id = $1
    `, [snapshotId, roomCount, messageCount]);
    await client.query("COMMIT");
    return { id: snapshotId, room_count: roomCount, message_count: messageCount };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

async function main() {
  const productionSnapshot = process.argv.includes("--vercel-initial-snapshot");
  if (
    productionSnapshot &&
    (process.env.VERCEL_ENV !== "production" ||
      process.env.VERCEL_PROJECT_NAME !== "genius-mox2" ||
      process.env.VERCEL_GIT_COMMIT_MESSAGE?.trim() !== "Import initial Wagie chat snapshot to Neon")
  ) {
    return;
  }
  const connectionString = process.env.WAGIE_CHAT_DATABASE_URL;
  if (!connectionString) throw new ImportError("WAGIE_CHAT_DATABASE_URL is missing.");
  const projectId = process.env.WAGIE_FIRESTORE_PROJECT_ID ?? (productionSnapshot ? "wagchat-e17ae" : undefined);
  if (!projectId) throw new ImportError("WAGIE_FIRESTORE_PROJECT_ID is missing.");
  const schema = await readFile(new URL("./chat-postgres-snapshot.sql", import.meta.url), "utf8");
  const raw = process.env.FCM_SERVICE_ACCOUNT_KEY;
  const account = raw ? JSON.parse(raw) : null;
  if (account && account.project_id !== projectId) {
    throw new ImportError("The service account belongs to another Firebase project.");
  }
  const db = new Firestore({
    projectId,
    useBigInt: true,
    preferRest: true,
    credentials: account ? { client_email: account.client_email, private_key: account.private_key } : undefined,
  });
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    // Capture the server's read time once. All room and message pages use that same snapshot.
    const { readTime } = await db.collection(paths.group).limit(1).get();
    const result = await importSnapshot({ client, db, projectId, readTime, schema });
    console.log("Verified chat snapshot:", JSON.stringify(result));
  } finally {
    await Promise.allSettled([client.end(), db.terminate()]);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    const code = typeof error.code === "string" || typeof error.code === "number" ? ` (${error.code})` : "";
    // Suppress connection details and source document contents in CLI output.
    console.error(error instanceof ImportError ? error.message : `Chat snapshot import failed${code}.`);
    process.exitCode = 1;
  });
}
