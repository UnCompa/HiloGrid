import type { Db } from "./types";
export type { Db, Row, Param } from "./types";

/** Abre SQLite con el driver nativo del runtime: bun:sqlite en Bun, node:sqlite en Node. */
export async function openDb(path: string): Promise<Db> {
  if (typeof (globalThis as any).Bun !== "undefined") return (await import("./bun")).openBun(path);
  return (await import("./node")).openNode(path);
}
