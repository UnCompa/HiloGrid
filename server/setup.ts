import { randomBytes } from "node:crypto";
import type { Store } from "./db";
import { hasUsers } from "./modules/auth/repository";

/** Código para crear el primer administrador: solo lo ve quien tiene acceso a la consola. */
export async function setupCode(store: Store) {
  const code = randomBytes(5).toString("hex");
  if (!(await store.tx(hasUsers))) console.log(`\nPrimer arranque: crea el administrador en la web con el código ${code}\n`);
  return code;
}
