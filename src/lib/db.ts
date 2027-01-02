import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, types, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { SCHEMA_SQL } from "./schema";

type SqlParam = string | number | boolean | null | bigint | Uint8Array | Date;

interface DbGlobals {
  __ihgPool?: Pool;
  __ihgReadyPromise?: Promise<void>;
  __ihgReady?: boolean;
  __ihgInitInProgress?: boolean;
}

const globalForDb = globalThis as unknown as DbGlobals;
const txStorage = new AsyncLocalStorage<PoolClient>();

// Kolom COUNT(*)/SUM() bertipe BIGINT di PostgreSQL — ubah ke number agar
// perilakunya sama dengan SQLite yang dipakai sebelumnya.
types.setTypeParser(20, (value) => Number(value));
types.setTypeParser(1700, (value) => Number(value));

// Kunci advisory level-transaksi (aman untuk PgBouncer / Neon pooler mode transaction).
const SCHEMA_LOCK_KEY = 728_461_904;

function resolveConnectionString(): string {
  const raw =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    "";
  if (!raw) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Tambahkan connection string PostgreSQL/Neon (mis. dari dashboard Neon) ke environment variables.",
    );
  }
  return raw;
}

function buildPool(): Pool {
  const url = new URL(resolveConnectionString());
  const sslDisabled = url.searchParams.get("sslmode") === "disable";
  // Parameter khusus libpq (channel_binding/sslmode) tidak dikenali driver pg.
  url.searchParams.delete("channel_binding");
  url.searchParams.delete("sslmode");
  url.searchParams.delete("uselibpqcompat");
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const useSsl = !sslDisabled && !isLocal;

  const pool = new Pool({
    connectionString: url.toString(),
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.DATABASE_POOL_MAX ?? 8),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    keepAlive: true,
  });
  pool.on("error", (error) => {
    console.error("[db] koneksi idle bermasalah:", error.message);
  });
  return pool;
}

export function getPool(): Pool {
  if (!globalForDb.__ihgPool) {
    globalForDb.__ihgPool = buildPool();
  }
  return globalForDb.__ihgPool;
}

// Ubah placeholder gaya SQLite (?) menjadi placeholder PostgreSQL ($1, $2, ...).
function toPgSql(sql: string): string {
  let index = 0;
  let out = "";
  let inQuote = false;
  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    if (char === "'") {
      if (inQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inQuote = !inQuote;
      out += char;
      continue;
    }
    if (char === "?" && !inQuote) {
      index += 1;
      out += `$${index}`;
      continue;
    }
    out += char;
  }
  return out;
}

// INSERT tanpa RETURNING: tambahkan RETURNING id agar lastInsertRowid tetap tersedia.
function withReturningId(sql: string): string {
  if (!/^\s*insert\s+into/i.test(sql)) return sql;
  if (/\breturning\b/i.test(sql)) return sql;
  return `${sql.replace(/;\s*$/, "")} RETURNING id`;
}

async function initializeDatabase(): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    const autoSeed = process.env.AUTO_SEED !== "false";
    let needsSeed = false;

    await client.query("BEGIN");
    try {
      // pg_advisory_xact_lock: kunci dipegang selama transaksi dan otomatis dilepas saat
      // COMMIT/ROLLBACK. Jangan pakai pg_advisory_lock (level sesi) di sini karena Neon
      // pooler (PgBouncer transaction mode) bisa memindahkan query ke backend lain sehingga
      // kunci tidak pernah terlepas dan instance serverless berikutnya menunggu selamanya.
      await client.query("SELECT pg_advisory_xact_lock($1)", [SCHEMA_LOCK_KEY]);
      await client.query(SCHEMA_SQL);
      const existing = await client.query<{ c: number }>(
        "SELECT COUNT(*)::int AS c FROM properties",
      );
      needsSeed = existing.rows[0].c === 0 && autoSeed;
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    }

    if (needsSeed) {
      globalForDb.__ihgInitInProgress = true;
      try {
        const seedModule = await import("./seed");
        await seedModule.seedIfEmpty();
      } finally {
        globalForDb.__ihgInitInProgress = false;
      }
    }

    globalForDb.__ihgReady = true;
  } finally {
    client.release();
  }
}

// Cek cepat (1 round-trip) apakah skema sudah ada & termigrasi. Jika ya, DDL tidak perlu
// dijalankan ulang — menghemat waktu cold start serverless (sebelumnya SCHEMA_SQL +
// advisory lock dijalankan di setiap instance baru).
async function isSchemaReady(): Promise<boolean> {
  try {
    const result = await getPool().query<{ ok: boolean }>(
      `SELECT (
         EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'photo_url'
         )
         AND EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'modules' AND column_name = 'division'
         )
         AND EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'certificates' AND column_name = 'is_published'
         )
         AND EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'final_decisions' AND column_name = 'hrd_note'
         )
         AND NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'ai_summaries' AND column_name = 'recommended_action'
         )
         AND NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'final_decisions' AND column_name = 'decision'
         )
         AND NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'final_decisions' AND column_name = 'notes'
         )
         AND EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = 'users'::regclass
             AND conname = 'users_role_check'
             AND pg_get_constraintdef(oid) LIKE '%hrd_staff%'
             AND pg_get_constraintdef(oid) LIKE '%supervisor%'
             AND pg_get_constraintdef(oid) LIKE '%probation%'
         )
       ) AS ok`,
    );
    return result.rows[0]?.ok === true;
  } catch {
    return false;
  }
}

export async function ensureDatabaseReady(): Promise<void> {
  if (globalForDb.__ihgReady || globalForDb.__ihgInitInProgress) return;
  if (!globalForDb.__ihgReadyPromise) {
    globalForDb.__ihgReadyPromise = (async () => {
      if (await isSchemaReady()) {
        globalForDb.__ihgReady = true;
        return;
      }
      await initializeDatabase();
    })().catch((error) => {
      globalForDb.__ihgReadyPromise = undefined;
      throw error;
    });
  }
  await globalForDb.__ihgReadyPromise;
}

async function runQuery<T extends QueryResultRow>(
  sql: string,
  params: SqlParam[],
): Promise<QueryResult<T>> {
  await ensureDatabaseReady();
  const client = txStorage.getStore();
  const pgSql = toPgSql(sql);
  if (client) return client.query<T>(pgSql, params);
  return getPool().query<T>(pgSql, params);
}

export async function all<T>(sql: string, ...params: SqlParam[]): Promise<T[]> {
  const result = await runQuery(sql, params);
  return result.rows.map((row) => ({ ...row }) as T);
}

export async function get<T>(sql: string, ...params: SqlParam[]): Promise<T | undefined> {
  const result = await runQuery(sql, params);
  const row = result.rows[0];
  return row === undefined ? undefined : ({ ...row } as T);
}

export async function run(
  sql: string,
  ...params: SqlParam[]
): Promise<{ changes: number; lastInsertRowid: number }> {
  const result = await runQuery(withReturningId(sql), params);
  const first = result.rows[0] as { id?: number | string } | undefined;
  return {
    changes: result.rowCount ?? 0,
    lastInsertRowid: first?.id !== undefined ? Number(first.id) : 0,
  };
}

export async function exec(sql: string): Promise<void> {
  await ensureDatabaseReady();
  const client = txStorage.getStore();
  if (client) {
    await client.query(sql);
    return;
  }
  await getPool().query(sql);
}

export async function transaction<T>(fn: () => Promise<T> | T): Promise<T> {
  const existing = txStorage.getStore();
  if (existing) return fn();
  await ensureDatabaseReady();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await txStorage.run(client, async () => fn());
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function resetDatabase(): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    try {
      await client.query("DROP TABLE IF EXISTS certificates, certificate_templates, final_decisions, ai_summaries, journey_confirmations, submissions, modules, audit_logs, users, properties CASCADE");
      await client.query(SCHEMA_SQL);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    }
    globalForDb.__ihgReady = true;
    globalForDb.__ihgReadyPromise = undefined;
  } finally {
    client.release();
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}
