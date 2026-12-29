// Restablece la contraseña de un usuario desde la consola del servidor:
//   npm run reset-password <usuario>     |     bun server/reset-password.ts <usuario>
// La contraseña se pide sin mostrarla (o se lee de la entrada estándar); vacía, se genera una.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { sql } from "drizzle-orm";
import { DB_PATH, PG_URL } from "./config";
import { openDb } from "./db";
import { hashPassword, newToken } from "./modules/auth/crypto";
import { newPassword } from "./modules/auth/input";
import { findByUsername, listUsers, setPassword } from "./modules/auth/repository";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function readPassword() {
  if (!process.stdin.isTTY) {
    let input = "";
    for await (const chunk of process.stdin.setEncoding("utf8")) input += chunk;
    return input.split(/\r?\n/)[0];
  }
  // La salida de readline se descarta para que lo tecleado no se vea.
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const rl = createInterface({ input: process.stdin, output: hidden, terminal: true });
  rl.on("SIGINT", () => {
    rl.close();
    process.stdout.write("\n");
    process.exit(130);
  });
  const ask = async (prompt: string) => {
    process.stdout.write(prompt);
    const answer = await rl.question("");
    process.stdout.write("\n");
    return answer;
  };
  const password = await ask("Contraseña nueva (vacía para generar una): ");
  if (password && (await ask("Repítela: ")) !== password) fail("Las contraseñas no coinciden");
  rl.close();
  return password;
}

const username = process.argv[2];
if (!username || process.argv.length > 3) fail("Uso: reset-password <usuario>   (la contraseña no se pasa como argumento)");
// Sin esta comprobación, una ruta equivocada crearía una base vacía.
if (!PG_URL && !existsSync(DB_PATH)) fail(`No existe la base de datos ${resolve(DB_PATH)}. Indica la correcta con DB_PATH.`);

const store = await openDb(DB_PATH);
// Con la app en marcha, espera a que termine de escribir en vez de fallar.
store.sqlite?.run(sql.raw("PRAGMA busy_timeout = 5000"));
console.log(`Base de datos: ${PG_URL ? "PostgreSQL (DATABASE_URL)" : resolve(DB_PATH)}`);

const user = await store.tx((db) => findByUsername(db, username));
if (!user) fail(`No existe el usuario «${username}». Usuarios: ${(await store.tx(listUsers)).map((u) => u.username).join(", ") || "ninguno"}`);

const typed = await readPassword();
const password = typed || newToken().slice(0, 16);
try {
  newPassword({ password });
} catch (error) {
  fail((error as Error).message);
}
const password_hash = await hashPassword(password);
await store.tx((db) => setPassword(db, user.id, password_hash));
await store.close();

if (!typed) console.log(`Contraseña generada: ${password}`);
console.log(`Contraseña de «${user.username}» cambiada. Se han cerrado sus sesiones y revocado sus tokens.`);
