import Database from "better-sqlite3";
import type { Db } from "./types";

export function openNode(path: string): Db {
  const db = new Database(path);
  const cache = new Map<string, Database.Statement>();
  const stmt = (sql: string) => {
    let s = cache.get(sql);
    if (!s) cache.set(sql, (s = db.prepare(sql)));
    return s;
  };
  return {
    all: (sql, ...p) => stmt(sql).all(...p) as any,
    get: (sql, ...p) => (stmt(sql).get(...p) ?? null) as any,
    run: (sql, ...p) => void stmt(sql).run(...p),
    exec: (sql) => void db.exec(sql),
    transaction: (fn) => db.transaction(fn)(),
  };
}
