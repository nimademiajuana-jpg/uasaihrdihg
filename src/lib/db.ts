import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

type SqlParam = string | number | null | bigint | Uint8Array;

const globalForDb = globalThis as unknown as { __ihgDb?: DatabaseSync };

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH;
  if (configured === ":memory:") return configured;
  if (configured) {
    // Path DATABASE_PATH bersifat runtime (opsional) — penanda ignore agar bundler
    // tidak melacak seluruh proyek hanya karena path dinamis ini.
    return path.isAbsolute(configured)
      ? configured
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  return path.join(process.cwd(), "data", "ihg-tracker.db");
}

function createDb(): DatabaseSync {
  const file = resolveDbPath();
  if (file !== ":memory:") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(SCHEMA_SQL);
  return database;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__ihgDb) {
    globalForDb.__ihgDb = createDb();
  }
  return globalForDb.__ihgDb;
}

// node:sqlite mengembalikan row dengan prototype null — React Server Components
// hanya meneruskan plain object ke client components, jadi row dinormalisasi dulu.
function toPlain<T>(row: unknown): T {
  return row !== null && typeof row === "object" ? ({ ...row } as T) : (row as T);
}

export function all<T>(sql: string, ...params: SqlParam[]): T[] {
  return getDb()
    .prepare(sql)
    .all(...params)
    .map((row) => toPlain<T>(row));
}

export function get<T>(sql: string, ...params: SqlParam[]): T | undefined {
  const row = getDb().prepare(sql).get(...params);
  return row === undefined ? undefined : toPlain<T>(row);
}

export function run(
  sql: string,
  ...params: SqlParam[]
): { changes: number; lastInsertRowid: number } {
  const result = getDb().prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export function exec(sql: string): void {
  getDb().exec(sql);
}

export function transaction<T>(fn: () => T): T {
  const database = getDb();
  database.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn();
    database.exec("COMMIT;");
    return result;
  } catch (error) {
    database.exec("ROLLBACK;");
    throw error;
  }
}

export function resetDatabase(): void {
  const database = getDb();
  database.exec("PRAGMA foreign_keys = OFF;");
  const tables = [
    "certificates",
    "certificate_templates",
    "final_decisions",
    "ai_summaries",
    "journey_confirmations",
    "submissions",
    "modules",
    "audit_logs",
    "users",
    "properties",
  ];
  for (const table of tables) {
    database.exec(`DROP TABLE IF EXISTS ${table};`);
  }
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(SCHEMA_SQL);
}

export function nowIso(): string {
  return new Date().toISOString();
}
