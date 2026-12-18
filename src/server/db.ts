import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

type PGliteDb = {
  query<T>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(text: string): Promise<unknown>;
  transaction<T>(fn: (tx: PGliteDb) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbReady?: Promise<void>; dbLocal?: Promise<PGliteDb> };

export type QueryFn = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export function newId(): string {
  return randomUUID();
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (databaseUrl !== "") {
    await postgres();
    return (await cache.dbPool!.query(text, params)).rows as T[];
  }
  const building = process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  const db = await local();
  return (await db.query<T>(text, params)).rows;
}

export async function withTransaction<T>(fn: (query: QueryFn) => Promise<T>): Promise<T> {
  if (databaseUrl !== "") {
    await postgres();
    const client = await cache.dbPool!.connect();
    try {
      await client.query("begin");
      const result = await fn(async (text, params = []) => (await client.query(text, params)).rows);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await local();
  return db.transaction(async (tx) =>
    fn(async <T>(text: string, params: unknown[] = []) => (await tx.query<T>(text, params)).rows as T[]),
  );
}

async function postgres(): Promise<void> {
  cache.dbPool ??= new pg.Pool(poolConfig(databaseUrl));
  cache.dbReady ??= applyPostgresMigrations(cache.dbPool).catch((error: unknown) => {
    cache.dbReady = undefined;
    throw error;
  });
  await cache.dbReady;
}

async function applyPostgresMigrations(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("set lock_timeout = '60s'");
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set((await client.query("select name from schema_migrations")).rows.map((row) => String(row.name)));
    const files = (await readdir("migrations").catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files.filter((name) => !done.has(name))) {
      await client.query("begin");
      try {
        await client.query(await readFile(`migrations/${file}`, "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.query("select pg_advisory_unlock(7272741)").catch(() => undefined);
    client.release();
  }
}

function poolConfig(connectionString: string): pg.PoolConfig {
  let hostname = "";
  try {
    hostname = new URL(connectionString.replace(/^postgres(?:ql)?:\/\//, "http://")).hostname;
  } catch {
    hostname = "";
  }
  const localHost = hostname === "" || hostname === "localhost" || hostname === "127.0.0.1";
  const sslMode = /(?:\?|&)sslmode=([^&]+)/.exec(connectionString)?.[1];
  const useSsl = sslMode !== undefined ? sslMode !== "disable" : !localHost;
  return {
    connectionString,
    max: 5,
    ssl: useSsl ? { rejectUnauthorized: sslMode === "verify-full" || sslMode === "verify-ca" } : undefined,
  };
}

async function local(): Promise<PGliteDb> {
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

async function startLocal(): Promise<PGliteDb> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.env.NODE_ENV === "development" ? ".pglite" : undefined);
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set((await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
    const files = (await readdir("migrations").catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files.filter((name) => !done.has(name))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db as unknown as PGliteDb;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
