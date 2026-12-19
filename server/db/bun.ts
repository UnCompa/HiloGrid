import { Database } from "bun:sqlite";
import type { Db } from "./types";

export function openBun(path: string): Db {
  const db = new Database(path, { create: true });
  return {
    all: (sql, ...p) => db.query(sql).all(...(p as any[])) as any,
    get: (sql, ...p) => (db.query(sql).get(...(p as any[])) ?? null) as any,
    run: (sql, ...p) => void db.query(sql).run(...(p as any[])),
    exec: (sql) => void db.run(sql),
    transaction: (fn) => db.transaction(fn)(),
  };
}
