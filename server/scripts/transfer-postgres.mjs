// One-time transfer for the five Prisma tables. Run with Node from server/.
// See README for connection settings and the source CA certificate.
import pg from "pg";
import { readFileSync } from "node:fs";

const tables = ["Profile", "ResumeAnalysis", "JobMatchAnalysis", "InterviewSession", "JobApplication"];
function postgresUrl(key) {
  let url;
  try {
    url = new URL(process.env[key]);
  } catch {
    throw new Error(`Set ${key} to a valid PostgreSQL URL.`);
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error(`Invalid ${key}`);
  return url;
}
const source = postgresUrl("SOURCE_DATABASE_URL");
const target = postgresUrl("DIRECT_URL");
if (process.argv.slice(2).some(arg => arg !== "--verify")) throw new Error("Unknown option");
const checkOnly = process.argv.includes("--verify");
if (!source.hostname.endsWith(".pooler.supabase.com") || source.search) {
  throw new Error("Use a Supabase session pooler URL without query parameters.");
}
if (target.hostname !== "127.0.0.1" &&
    (!target.hostname.endsWith(".neon.tech") || target.hostname.includes("-pooler.") ||
     target.searchParams.get("sslmode") !== "verify-full")) {
  throw new Error("Use a direct Neon URL with sslmode=verify-full.");
}

const from = new pg.Client({
  connectionString: source.href,
  ssl: { ca: readFileSync(process.env.SUPABASE_CA_FILE), rejectUnauthorized: true },
  connectionTimeoutMillis: 15000,
});
const to = new pg.Client({ connectionString: target.href, enableChannelBinding: true, connectionTimeoutMillis: 15000 });

async function read(client, query, values) {
  return (await client.query({ text: query, values, rowMode: "array" })).rows;
}
async function compare(query, label) {
  const [a, b] = await Promise.all([read(from, query), read(to, query)]);
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(label + " differs");
  return a;
}

try {
  await Promise.all([from.connect(), to.connect()]);
  await from.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await to.query(checkOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
  for (const db of [from, to]) {
    await db.query("SET LOCAL row_security = off; SET LOCAL DateStyle = 'ISO, YMD'; SET LOCAL lock_timeout = '5s'");
  }
  const schema = await compare(
    "SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename", "Public tables");
  if (schema.length !== tables.length + 1 || schema.some(([, rls]) => !rls)) throw new Error("Unexpected schema or RLS");
  const migrations = await compare(
    "SELECT migration_name, checksum, finished_at IS NOT NULL AND rolled_back_at IS NULL FROM public._prisma_migrations ORDER BY migration_name",
    "Prisma migrations",
  );
  if (migrations.length !== 6 || migrations.some(([, , done]) => !done)) {
    throw new Error("Expected six successful migrations");
  }
  await compare("SELECT table_name, column_name, udt_name, is_nullable FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position", "Columns");
  if (!checkOnly) {
    await to.query("LOCK TABLE " + tables.map(t => 'public."' + t + '"').join(", ") + " IN EXCLUSIVE MODE");
    for (const t of tables) {
      if ((await read(to, 'SELECT 1 FROM public."' + t + '" LIMIT 1')).length) {
        throw new Error("Destination contains data. Refusing to overwrite " + t);
      }
    }
  }
  for (const t of tables) {
    const table = 'public."' + t + '"';
    const seq = 'public."' + t + '_id_seq"';
    // Native PostgreSQL composite text preserves JSON null vs SQL NULL,
    // array escaping and timestamp precision without JS type conversions.
    const records = 'SELECT r::text FROM ' + table + ' r ORDER BY id';
    const position = 'SELECT last_value::text, is_called FROM ' + seq;
    if (!checkOnly) {
      const rows = await read(from, records);
      if (rows.length) {
        await to.query('INSERT INTO ' + table + ' SELECT * FROM unnest($1::' + table + '[])', [rows.map(([r]) => r)]);
      }
      const [[last, called]] = await read(from, position);
      // RESTART participates in rollback. setval would survive a failed transfer.
      if (!/^[1-9]\d*$/.test(last)) throw new Error("Invalid sequence value");
      await to.query('ALTER SEQUENCE ' + seq + ' RESTART WITH ' + last);
      if (called) await to.query("SELECT nextval($1::regclass)", [seq]);
    }
    const rows = await compare(records, t);
    await compare(position, t + " sequence");
    console.log(t, rows.length, "rows and ID sequence verified");
  }
  await to.query("COMMIT");
  console.log(checkOnly ? "Verification complete" : "Transfer committed");
} catch (error) {
  await to.query("ROLLBACK").catch(() => {});
  // Driver errors can include entire records. Keep those out of logs.
  console.error("Transfer failed:", error.code || error.message);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([from.end(), to.end()]);
}
