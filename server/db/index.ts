import { sql } from "drizzle-orm";
import type { SQLiteAsyncDatabase } from "drizzle-orm/sqlite-core/async/db";
import { PG_URL } from "../config";

/**
 * Base de Drizzle dentro de una transacción. Tipada como la de SQLite; con Postgres es la suya,
 * así que usa solo `await consulta` (sin `.all()`, `.get()` ni `.run()`, que allí no existen).
 */
export type Db = SQLiteAsyncDatabase<"sync", unknown>;
export type Store = {
  /** La única forma de consultar: las transacciones no se solapan y ninguna consulta se cuela en otra. */
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
  /** Acceso directo, solo con SQLite y solo para migrar al arrancar. */
  sqlite?: Db;
  close: () => void | Promise<void>;
};

/** Abre Postgres si hay DATABASE_URL; si no, SQLite en `path` con el driver nativo del runtime. */
export async function openDb(path: string): Promise<Store> {
  if (PG_URL) return openPg(PG_URL);
  if (typeof (globalThis as { Bun?: unknown }).Bun !== "undefined") {
    const { Database } = await import("bun:sqlite");
    const { drizzle } = await import("drizzle-orm/bun-sqlite");
    const client = new Database(path, { create: true });
    return sqliteStore(drizzle({ client }), (s) => client.exec(s), () => client.close());
  }
  const { DatabaseSync } = await import("node:sqlite");
  const { drizzle } = await import("drizzle-orm/node-sqlite");
  const client = new DatabaseSync(path);
  return sqliteStore(drizzle({ client }), (s) => client.exec(s), () => client.close());
}

/** SQLite tiene una sola conexión: las transacciones hacen cola, una detrás de otra. */
function sqliteStore(db: Db, exec: (statement: string) => void, close: () => void): Store {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    sqlite: db,
    close,
    tx(work) {
      const result = queue.then(async () => {
        exec("BEGIN");
        try {
          const value = await work(db);
          exec("COMMIT");
          return value;
        } catch (error) {
          try {
            exec("ROLLBACK");
          } catch {} // SQLite ya la deshizo; importa el error original
          throw error;
        }
      });
      queue = result.catch(() => {});
      return result;
    },
  };
}

async function openPg(url: string): Promise<Store> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const client = postgres(url, { onnotice: () => {} });
  const db = drizzle({ client });
  return {
    close: () => client.end({ timeout: 5 }),
    tx: (work) =>
      db.transaction(async (tx) => {
        // shortcut: un cerrojo global pone todo en serie, como SQLite (también entre varias instancias);
        // si llega a ser el cuello de botella, separar las lecturas y bloquear solo las escrituras.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(4857)`);
        return work(tx as unknown as Db);
      }),
  };
}
