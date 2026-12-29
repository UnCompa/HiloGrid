import type { SQLiteAsyncDatabase } from "drizzle-orm/sqlite-core/async/db";

/** Base de Drizzle (o una transacción). Ambos drivers son síncronos. */
export type Db = SQLiteAsyncDatabase<"sync", unknown>;
export type Connection = { db: Db; close: () => void };

/** Abre SQLite con el driver nativo del runtime: bun:sqlite en Bun, node:sqlite en Node. */
export async function openDb(path: string): Promise<Connection> {
  if (typeof (globalThis as { Bun?: unknown }).Bun !== "undefined") {
    const { Database } = await import("bun:sqlite");
    const { drizzle } = await import("drizzle-orm/bun-sqlite");
    const client = new Database(path, { create: true });
    return { db: drizzle({ client }), close: () => client.close() };
  }
  const { DatabaseSync } = await import("node:sqlite");
  const { drizzle } = await import("drizzle-orm/node-sqlite");
  const client = new DatabaseSync(path);
  return { db: drizzle({ client }), close: () => client.close() };
}
