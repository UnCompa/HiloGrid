import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { Db, Param } from "./types";

/** Node ≥ 22.13: SQLite integrado (`node:sqlite`), sin módulos nativos que compilar. */
export function openNode(path: string): Db {
  const db = new DatabaseSync(path);
  const cache = new Map<string, StatementSync>();
  const stmt = (sql: string) => {
    let s = cache.get(sql);
    if (!s) cache.set(sql, (s = db.prepare(sql)));
    return s;
  };

  let depth = 0; // BEGIN en el nivel 0; SAVEPOINT en los anidados
  return {
    all: (sql, ...p: Param[]) => stmt(sql).all(...p) as any,
    get: (sql, ...p: Param[]) => (stmt(sql).get(...p) ?? null) as any,
    run: (sql, ...p: Param[]) => void stmt(sql).run(...p),
    exec: (sql) => void db.exec(sql),
    transaction<T>(fn: () => T): T {
      const name = `sp_${depth}`;
      db.exec(depth === 0 ? "BEGIN" : `SAVEPOINT ${name}`);
      depth++;
      try {
        const result = fn();
        depth--;
        db.exec(depth === 0 ? "COMMIT" : `RELEASE ${name}`);
        return result;
      } catch (e) {
        depth--;
        db.exec(depth === 0 ? "ROLLBACK" : `ROLLBACK TO ${name}; RELEASE ${name}`);
        throw e;
      }
    },
  };
}
