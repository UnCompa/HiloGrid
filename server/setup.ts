import { randomBytes } from "node:crypto";
import type { Db } from "./db";
import { hasUsers } from "./modules/auth/repository";

/** Código para crear el primer administrador: solo lo ve quien tiene acceso a la consola. */
export function setupCode(db: Db) {
  const code = randomBytes(5).toString("hex");
  if (!hasUsers(db)) console.log(`\nPrimer arranque: crea el administrador en la web con el código ${code}\n`);
  return code;
}
