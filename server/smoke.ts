// Prueba de humo de la API. Se ejecuta igual en ambos runtimes:
//   bun server/smoke.ts     |     tsx server/smoke.ts
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";

const tmp = mkdtempSync(join(tmpdir(), "hilogrid-smoke-"));
// Con DATABASE_URL se prueba contra Postgres, en una base desechable para no tocar la de nadie.
const serverUrl = process.env.DATABASE_URL;
let dropDatabase = async () => {};
if (serverUrl) {
  const { default: postgres } = await import("postgres");
  const admin = postgres(serverUrl, { max: 1 });
  const name = `hilogrid_smoke_${process.pid}_${Date.now()}`;
  await admin.unsafe(`CREATE DATABASE ${name}`);
  const url = new URL(serverUrl);
  url.pathname = name;
  process.env.DATABASE_URL = url.href;
  dropDatabase = async () => {
    await admin.unsafe(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.end();
  };
}
// Se importan después: el motor se elige al cargar la configuración.
const { createApp } = await import("./app");
const { openDb } = await import("./db");
const { initSchema } = await import("./db/migrate");
const { projects } = await import("./db/schema");

const store = await openDb(":memory:");
await initSchema(store);
await initSchema(store); // un segundo arranque no repite los ejemplos
const app = createApp(store, { setupCode: "codigo" });
const runtime = typeof (globalThis as any).Bun !== "undefined" ? "Bun" : "Node";

/** Cliente con su propia cookie de sesión. */
function client(target = app) {
  let cookie = "";
  return async (method: string, path: string, body?: unknown) => {
    const res = await target.request(path, {
      method,
      headers: { cookie, ...(method === "GET" ? {} : { "Content-Type": "application/json" }) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return { status: res.status, json: (await res.json()) as any };
  };
}
const call = client();
const account = { username: "admin", name: "Admin", password: "secreto123" };

// Sin sesión no se entra, y el primer usuario exige el código de la consola
assert.equal((await call("GET", "/api/projects")).status, 401);
assert.equal((await call("GET", "/api/auth/status")).json.setup, true);
assert.equal((await call("POST", "/api/auth/setup", { ...account, code: "no" })).status, 403);
const setups = await Promise.all([1, 2].map(() => call("POST", "/api/auth/setup", { ...account, code: "codigo" })));
assert.deepEqual(setups.map((s) => s.status).sort(), [201, 403], "un solo primer usuario");

// Una transacción fallida no deja rastro, y nadie ve lo que aún no está confirmado
const countProjects = () => store.tx(async (db) => (await db.select().from(projects)).length);
const failing = store.tx(async (db) => {
  await db.insert(projects).values({ name: "fantasma" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  throw new Error("deshacer");
});
const [outcome, seen] = await Promise.allSettled([failing, countProjects()]);
assert.equal(outcome.status, "rejected");
assert.equal(seen.status === "fulfilled" && seen.value, 2);
assert.equal(await countProjects(), 2);

// Datos de ejemplo
let r = await call("GET", "/api/projects");
assert.equal(r.status, 200);
assert.equal(r.json.length, 2);
assert.equal(r.json[0].total, 10);

r = await call("GET", "/api/projects/1/tasks");
const auth = r.json.find((t: any) => t.title === "API de autenticación");
assert.equal(auth.blockers, 1, "bloqueo activo");
assert.ok(auth.decisions >= 1);
assert.deepEqual(auth.deps, [2]);

// Crear proyecto y tarea
const p = (await call("POST", "/api/projects", { name: "Prueba" })).json;
assert.equal((await call("POST", "/api/projects", { name: "  " })).status, 400);
const t = (await call("POST", `/api/projects/${p.id}/tasks`, { title: "A" })).json;
const t2 = (await call("POST", `/api/projects/${p.id}/tasks`, { title: "B" })).json;
assert.equal(t.status, "todo");
assert.equal(t.activity, 1, "registra «Tarea creada»");

// Editar: estado, prioridad, responsable y dependencias generan entradas en el hilo
r = await call("PATCH", `/api/tasks/${t2.id}`, { status: "doing", priority: "alta", assignee: "Ana", deps: [t.id] });
assert.equal(r.status, 200);
assert.deepEqual(r.json.deps, [t.id]);
assert.equal(r.json.activity, 5);
assert.equal((await call("PATCH", `/api/tasks/${t2.id}`, { status: "nope" })).status, 400);
assert.equal((await call("PATCH", `/api/tasks/${t2.id}`, { deps: [t2.id] })).json.deps.length, 0, "ignora auto-dependencia");
assert.equal((await call("PATCH", `/api/tasks/999999`, { title: "x" })).status, 404);

// Hilo: nota con tag, bloqueo activo y resolución
const e = (await call("POST", `/api/tasks/${t.id}/thread`, { body: "Falta acceso", tag: "blocker" })).json;
assert.equal((await call("POST", `/api/tasks/${t.id}/thread`, { body: "x", tag: "otro" })).status, 400);
assert.equal((await call("GET", `/api/projects/${p.id}/tasks`)).json[0].blockers, 1);
await call("PATCH", `/api/entries/${e.id}`, { resolved: true });
assert.equal((await call("GET", `/api/projects/${p.id}/tasks`)).json[0].blockers, 0);

// Borrados en cascada
await call("DELETE", `/api/tasks/${t.id}`);
assert.deepEqual((await call("GET", `/api/projects/${p.id}/tasks`)).json[0].deps, [], "se limpia la dependencia");
await call("DELETE", `/api/projects/${p.id}`);
assert.equal((await call("GET", "/api/projects")).json.length, 2);

// Robustez: tipo de contenido, tamaño, tipos, ciclos y recursos inexistentes
const raw = (body: string, type: string) => app.request("/api/auth/login", { method: "POST", headers: { "Content-Type": type }, body });
assert.equal((await raw('{"username":"x"}', "text/plain")).status, 415, "bloquea formularios de otra web");
assert.equal((await raw("{", "application/json")).status, 400);
assert.equal((await raw(JSON.stringify({ name: "x".repeat(70_000) }), "application/json")).status, 413);
assert.equal((await call("POST", "/api/projects", { name: 5 })).status, 400);
assert.equal((await call("POST", "/api/projects", { name: "x".repeat(201) })).status, 400);
const [a, b, c] = await Promise.all(
  ["a", "b", "c"].map(async (title) => (await call("POST", "/api/projects/1/tasks", { title })).json.id as number),
);
assert.equal((await call("PATCH", `/api/tasks/${b}`, { deps: [a] })).status, 200);
assert.equal((await call("PATCH", `/api/tasks/${c}`, { deps: [b] })).status, 200);
assert.equal((await call("PATCH", `/api/tasks/${a}`, { deps: [c] })).status, 400, "ciclo indirecto");
assert.equal((await call("PATCH", `/api/tasks/${a}`, { deps: ["1"] })).status, 400);
for (const [method, path, body] of [
  ["PATCH", "/api/projects/999", { name: "x" }],
  ["DELETE", "/api/projects/999"],
  ["DELETE", "/api/tasks/999"],
  ["PATCH", "/api/entries/999", { resolved: true }],
  ["POST", "/api/tasks/999/thread", { body: "x" }],
] as const)
  assert.equal((await call(method, path, body)).status, 404, `${method} ${path}`);

// Migración desde una base antigua: las claves foráneas de las hijas deben seguir apuntando a `tasks` (solo SQLite)
if (!serverUrl) {
  const legacy = await openDb(":memory:");
  for (const statement of [
    "CREATE TABLE projects (id INTEGER PRIMARY KEY, name TEXT, created_at TEXT)",
    "CREATE TABLE tasks (id INTEGER PRIMARY KEY, project_id INTEGER, title TEXT, description TEXT DEFAULT '', status TEXT CHECK (status IN ('todo','doing','done')), created_at TEXT)",
    "CREATE TABLE entries (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, kind TEXT, tag TEXT, body TEXT, author TEXT, resolved INTEGER DEFAULT 0, created_at TEXT)",
    "INSERT INTO projects VALUES (1, 'p', '')",
    "INSERT INTO tasks VALUES (1, 1, 't', '', 'todo', '')",
    "INSERT INTO entries (task_id, kind, body, author) VALUES (1, 'note', 'n', 'a')",
  ])
    legacy.sqlite!.run(sql.raw(statement));
    await initSchema(legacy);
  const migrated = client(createApp(legacy, { setupCode: "codigo" }));
  await migrated("POST", "/api/auth/setup", { ...account, code: "codigo" });
  assert.equal((await migrated("POST", "/api/tasks/1/thread", { body: "x" })).status, 201);
  assert.equal((await migrated("GET", "/api/tasks/1/thread")).json.length, 2);
}

// ---------- Permisos ----------
assert.equal((await call("POST", "/api/users", { username: "eva", name: "Eva", password: "corta" })).status, 400);
const eva = (await call("POST", "/api/users", { username: "eva", name: "Eva", password: "secreto123" })).json;
assert.equal(eva.is_admin, false);
assert.equal(eva.password_hash, undefined, "nunca se devuelve el hash");
const asEva = client();
assert.equal((await asEva("POST", "/api/auth/login", { username: "eva", password: "mala" })).status, 401);
assert.equal((await asEva("POST", "/api/auth/login", { username: "EVA", password: "secreto123" })).status, 200);
assert.equal((await asEva("GET", "/api/users")).status, 403);
assert.deepEqual((await asEva("GET", "/api/projects")).json, [], "no ve proyectos ajenos");
assert.equal((await asEva("GET", "/api/projects/1/tasks")).status, 404);
assert.equal((await asEva("GET", "/api/tasks/1/thread")).status, 404);

await call("PUT", "/api/projects/1/members", { username: "eva", role: "viewer" });
assert.equal((await asEva("GET", "/api/projects")).json[0].role, "viewer");
assert.equal((await asEva("GET", "/api/tasks/1/thread")).status, 200);
for (const [method, path, body] of [
  ["POST", "/api/projects/1/tasks", { title: "x" }],
  ["PATCH", "/api/tasks/1", { title: "x" }],
  ["DELETE", "/api/tasks/1"],
  ["POST", "/api/tasks/1/thread", { body: "x" }],
  ["PATCH", "/api/projects/1", { name: "x" }],
  ["PUT", "/api/projects/1/members", { username: "eva", role: "owner" }],
] as const)
  assert.equal((await asEva(method, path, body)).status, 403, `lector: ${method} ${path}`);

await call("PUT", "/api/projects/1/members", { username: "eva", role: "editor" });
const note = (await asEva("POST", "/api/tasks/1/thread", { body: "hola", author: "Otra persona" })).json;
assert.equal(note.author, "Eva", "el autor sale de la sesión, no del cuerpo");
assert.equal((await asEva("DELETE", "/api/projects/1")).status, 403);
const own = (await asEva("POST", "/api/projects", { name: "De Eva" })).json;
assert.equal(own.role, "owner");
assert.equal((await asEva("DELETE", `/api/projects/${own.id}/members/${eva.id}`)).status, 400, "queda un propietario");

// ---------- MCP ----------
const { token } = (await asEva("POST", "/api/auth/tokens", { name: "agente" })).json;
const rpc = async (method: string, params: unknown, bearer = token) => {
  const res = await app.request("/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${bearer}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await res.text();
  const data = body.startsWith("{") ? body : (body.split("\n").find((l) => l.startsWith("data: "))?.slice(6) ?? "{}");
  return { status: res.status, result: JSON.parse(data).result };
};
const tool = (name: string, args: object) => rpc("tools/call", { name, arguments: args });
assert.equal((await rpc("tools/list", {}, "hg_falso")).status, 401);
const names = (await rpc("tools/list", {})).result.tools.map((t: any) => t.name);
assert.ok(names.includes("add_note") && !names.some((n: string) => n.startsWith("delete")));
const added = JSON.parse((await tool("add_note", { task_id: 1, body: "Decidido por el agente", tag: "decision" })).result.content[0].text);
assert.equal(added.author, "Eva (agente)");
await call("PUT", "/api/projects/1/members", { username: "eva", role: "viewer" });
assert.equal((await tool("add_note", { task_id: 1, body: "x" })).result.isError, true, "el token hereda los permisos");

// Carreras: el último propietario, ciclos de dependencias y usuarios repetidos
const bea = (await call("POST", "/api/users", { username: "bea", name: "Bea", password: "secreto123", is_admin: true })).json;
assert.equal((await call("POST", "/api/users", { username: "BEA", name: "Otra", password: "secreto123" })).status, 400);
const twins = await Promise.all(["leo", "Leo"].map((username) => call("POST", "/api/users", { username, name: "Leo", password: "secreto123" })));
assert.deepEqual(twins.map((t) => t.status).sort(), [201, 400], "usuario único sin distinguir mayúsculas");
const shared = (await call("POST", "/api/projects", { name: "Compartido" })).json;
await call("PUT", `/api/projects/${shared.id}/members`, { username: "bea", role: "owner" });
const demotions = await Promise.all(["admin", "bea"].map((username) => call("PUT", `/api/projects/${shared.id}/members`, { username, role: "viewer" })));
assert.deepEqual(demotions.map((d) => d.status).sort(), [200, 400], "queda un propietario");
const x = (await call("POST", `/api/projects/${shared.id}/tasks`, { title: "x" })).json.id;
const y = (await call("POST", `/api/projects/${shared.id}/tasks`, { title: "y" })).json.id;
const cycle = await Promise.all([call("PATCH", `/api/tasks/${x}`, { deps: [y] }), call("PATCH", `/api/tasks/${y}`, { deps: [x] })]);
assert.deepEqual(cycle.map((c) => c.status).sort(), [200, 400], "sin ciclo");
assert.equal((await call("GET", "/api/projects/99999999999/tasks")).status, 404);
assert.equal((await call("POST", "/api/projects", { name: "a\u0000b" })).status, 400);
await call("DELETE", `/api/users/${bea.id}`);

// Cerrar sesión y borrar usuario invalidan sesiones y tokens
assert.equal((await call("DELETE", "/api/users/1")).status, 400);
await call("DELETE", `/api/users/${eva.id}`);
assert.equal((await asEva("GET", "/api/projects")).status, 401);
assert.equal((await rpc("tools/list", {})).status, 401);
await call("POST", "/api/auth/logout", {});
assert.equal((await call("GET", "/api/projects")).status, 401);

// ---------- Caducidad y revocación de tokens ----------
{
  const [s, pg] = [await openDb(join(tmp, "cuenta.db")), !!serverUrl];
  await initSchema(s);
  const target = createApp(s, { setupCode: "codigo" });
  const root = client(target);
  await root("POST", "/api/auth/setup", { ...account, code: "codigo" }); // con Postgres ya existe
  assert.equal((await root("POST", "/api/auth/login", account)).status, 200);
  const zoe = (await root("POST", "/api/users", { username: "zoe", name: "Zoe", password: "secreto123" })).json;
  const signIn = async (password: string) => {
    const c = client(target);
    return { c, status: (await c("POST", "/api/auth/login", { username: "zoe", password })).status };
  };
  const mcp = async (token: string) =>
    (
      await target.request("/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      })
    ).status;
  const exec = (statement: string) =>
    s.sqlite ? s.sqlite.run(sql.raw(statement)) : s.tx((db) => (db as unknown as { execute(q: unknown): Promise<unknown> }).execute(sql.raw(statement)));
  const daysLeft = (t: { expires_at: string }) => Math.round((Date.parse(t.expires_at) - Date.now()) / 86_400_000);

  const { c: one } = await signIn("secreto123");
  const byDefault = (await one("POST", "/api/auth/tokens", { name: "a" })).json;
  assert.equal(daysLeft(byDefault), 90);
  assert.equal(daysLeft((await one("POST", "/api/auth/tokens", { name: "b", days: 365 })).json), 365);
  for (const days of [7, "30", -1]) assert.equal((await one("POST", "/api/auth/tokens", { name: "c", days })).status, 400);
  assert.equal(await mcp(byDefault.token), 200);
  await exec(`UPDATE api_tokens SET expires_at = '2000-01-01T00:00:00.000Z' WHERE id = ${byDefault.id}`);
  assert.equal(await mcp(byDefault.token), 401, "token caducado");

  // Migración: base sin la columna; el token que ya existía recibe 90 días
  const old = (await one("POST", "/api/auth/tokens", { name: "antiguo", days: 30 })).json;
  await exec("ALTER TABLE api_tokens DROP COLUMN expires_at");
  await initSchema(s);
  await initSchema(s);
  assert.deepEqual((await one("GET", "/api/auth/tokens")).json.map(daysLeft), [90, 90, 90]);
  assert.equal(await mcp(old.token), 200);

  // Cambiar la contraseña: cierra las demás sesiones y revoca los tokens
  const { c: two } = await signIn("secreto123");
  assert.equal((await one("POST", "/api/auth/password", { current: "secreto123", password: "secreto456" })).status, 200);
  assert.equal((await one("GET", "/api/projects")).status, 200, "la sesión actual sigue");
  assert.equal((await two("GET", "/api/projects")).status, 401);
  assert.equal(await mcp(old.token), 401);

  // Restablecerla un administrador cierra todas
  const afterChange = (await one("POST", "/api/auth/tokens", { name: "d" })).json.token;
  assert.equal((await root("PATCH", `/api/users/${zoe.id}`, { password: "secreto789" })).status, 200);
  assert.equal((await one("GET", "/api/projects")).status, 401);
  assert.equal(await mcp(afterChange), 401);

  // Comando de consola: lee de la entrada estándar o genera la contraseña
  const cli = (username: string, input: string) =>
    spawnSync(process.execPath, [...process.execArgv, "server/reset-password.ts", username], {
      input,
      encoding: "utf8",
      env: { ...process.env, DB_PATH: join(tmp, pg ? "no-existe.db" : "cuenta.db") },
    });
  const { c: three } = await signIn("secreto789");
  const beforeCli = (await three("POST", "/api/auth/tokens", { name: "e" })).json.token;
  assert.equal(cli("nadie", "secreto000\n").status, 1);
  assert.equal(cli("zoe", "corta\n").status, 1);
  assert.equal((await three("GET", "/api/projects")).status, 200, "un intento fallido no cambia nada");
  const read = cli("ZOE", "desde consola\n");
  assert.equal(read.status, 0, read.stderr);
  assert.ok(!read.stdout.includes("desde consola"));
  assert.equal((await three("GET", "/api/projects")).status, 401);
  assert.equal(await mcp(beforeCli), 401);
  assert.equal((await signIn("desde consola")).status, 200);
  const generated = cli("zoe", "").stdout.match(/Contraseña generada: (\S+)/)![1];
  assert.equal((await signIn(generated)).status, 200);
  if (!pg) assert.equal(spawnSync(process.execPath, [...process.execArgv, "server/reset-password.ts", "zoe"], { input: "", env: { ...process.env, DB_PATH: join(tmp, "no-existe.db") } }).status, 1, "no crea una base vacía");
  await s.close();
}
rmSync(tmp, { recursive: true, force: true });

console.log(`✓ API OK en ${runtime} con ${serverUrl ? "Postgres" : "SQLite"}`);
await store.close();
await dropDatabase();
