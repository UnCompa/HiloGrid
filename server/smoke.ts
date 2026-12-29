// Prueba de humo de la API. Se ejecuta igual en ambos runtimes:
//   bun server/smoke.ts     |     tsx server/smoke.ts
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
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
r = await call("PATCH", `/api/tasks/${t2.id}`, { status: "doing", priority: "alta", assignee_id: 1, deps: [t.id] });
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

// Los errores llevan un código estable para traducirlos, además del texto en español
assert.deepEqual((await call("POST", "/api/projects", { name: "x".repeat(201) })).json, { error: "name: máximo 200 caracteres", code: "tooLong", params: { field: "name", max: 200 } });
assert.deepEqual((await call("GET", "/api/tasks/999999/thread")).json, { error: "Tarea no encontrada", code: "taskNotFound" });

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

// ---------- Papelera ----------
{
  const get = async (path: string) => (await call("GET", path)).json;
  const boss = { username: "tito", name: "Tito", password: "secreto123" };
  const tito = (await call("POST", "/api/users", boss)).json;
  const asTito = client();
  await asTito("POST", "/api/auth/login", boss);
  const role = (projectId: number, value: string) => call("PUT", `/api/projects/${projectId}/members`, { username: "tito", role: value });
  const before = (await get("/api/projects")).length;
  const pid = (await call("POST", "/api/projects", { name: "Con papelera" })).json.id;
  const make = async (title: string) => (await call("POST", `/api/projects/${pid}/tasks`, { title })).json.id as number;
  const [one, two, three] = [await make("uno"), await make("dos"), await make("tres")];
  await call("PATCH", `/api/tasks/${two}`, { status: "done", deps: [one] });
  await call("PATCH", `/api/tasks/${one}`, { deps: [three] });
  const block = (await call("POST", `/api/tasks/${one}/thread`, { body: "nota", tag: "blocker" })).json;
  const thread = await get(`/api/tasks/${one}/thread`);
  const secret = (await call("POST", "/api/auth/tokens", { name: "papelera" })).json.token;
  const mcp = async (name: string, args: object) => {
    const res = await app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    });
    const body = await res.text();
    return JSON.parse(body.startsWith("{") ? body : body.split("\n").find((l) => l.startsWith("data: "))!.slice(6)).result;
  };
  const hidden = async (id: number, entryId: number) => {
    for (const [method, path, body] of [
      ["GET", `/api/tasks/${id}/thread`],
      ["POST", `/api/tasks/${id}/thread`, { body: "x" }],
      ["PATCH", `/api/tasks/${id}`, { title: "x" }],
      ["DELETE", `/api/tasks/${id}`],
      ["PATCH", `/api/entries/${entryId}`, { resolved: true }],
    ] as const)
      assert.equal((await call(method, path, body)).status, 404, `oculta: ${method} ${path}`);
    for (const [name, args] of [
      ["get_thread", { task_id: id }],
      ["add_note", { task_id: id, body: "x" }],
      ["update_task", { task_id: id, title: "x" }],
      ["resolve_blocker", { entry_id: entryId, resolved: true }],
    ] as const)
      assert.equal((await mcp(name, args)).isError, true, `oculta por MCP: ${name}`);
  };

  // Restaurar o purgar algo que no está en la papelera no hace nada
  assert.equal((await call("DELETE", `/api/trash/tasks/${one}`)).status, 404);
  assert.equal((await call("DELETE", `/api/trash/projects/${pid}`)).status, 404);

  // Una tarea en la papelera
  assert.equal((await call("DELETE", `/api/tasks/${one}`)).status, 200);
  await hidden(one, block.id);
  let list = await get(`/api/projects/${pid}/tasks`);
  assert.deepEqual(list.map((t: any) => [t.id, t.deps]), [[two, []], [three, []]]);
  assert.equal(list[0].deleted_at, undefined);
  assert.equal((await get("/api/projects")).find((p: any) => p.id === pid).total, 2);
  assert.equal(JSON.parse((await mcp("list_tasks", { project_id: pid })).content[0].text).length, 2);
  assert.equal((await call("PATCH", `/api/tasks/${three}`, { deps: [one] })).status, 400, "no se depende de la papelera");
  assert.equal((await call("PATCH", `/api/tasks/${three}`, { deps: [two] })).status, 400, "ni se crea un ciclo a través de ella");
  assert.equal((await call("PATCH", `/api/tasks/${two}`, { deps: [] })).status, 200, "editar no pierde el enlace oculto");

  // Mismos permisos que para eliminar
  assert.equal((await asTito("POST", `/api/trash/tasks/${one}/restore`, {})).status, 404, "ajeno");
  await role(pid, "viewer");
  assert.deepEqual((await asTito("GET", "/api/trash")).json, { projects: [], tasks: [] });
  assert.equal((await asTito("POST", `/api/trash/tasks/${one}/restore`, {})).status, 403);
  assert.equal((await asTito("DELETE", `/api/trash/tasks/${one}`)).status, 403);
  await role(pid, "editor");
  assert.deepEqual((await asTito("GET", "/api/trash")).json.tasks.map((t: any) => [t.id, t.project_name]), [[one, "Con papelera"]]);
  assert.equal((await asTito("POST", `/api/trash/tasks/${one}/restore`, {})).status, 200);
  list = await get(`/api/projects/${pid}/tasks`);
  assert.deepEqual(list.map((t: any) => t.deps), [[three], [one], []], "vuelven las dependencias");
  assert.deepEqual(await get(`/api/tasks/${one}/thread`), thread, "vuelve el hilo");

  // Un proyecto en la papelera (con una tarea que ya estaba en ella)
  await call("DELETE", `/api/tasks/${three}`);
  assert.equal((await asTito("DELETE", `/api/projects/${pid}`)).status, 403);
  assert.equal((await call("DELETE", `/api/projects/${pid}`)).status, 200);
  await hidden(one, block.id);
  assert.equal((await get("/api/projects")).length, before);
  assert.equal(JSON.parse((await mcp("list_projects", {})).content[0].text).some((p: any) => p.id === pid), false);
  assert.equal((await mcp("create_task", { project_id: pid, title: "x" })).isError, true);
  for (const [method, path, body] of [
    ["GET", `/api/projects/${pid}/tasks`],
    ["POST", `/api/projects/${pid}/tasks`, { title: "x" }],
    ["PATCH", `/api/projects/${pid}`, { name: "x" }],
    ["DELETE", `/api/projects/${pid}`],
    ["GET", `/api/projects/${pid}/members`],
    ["PUT", `/api/projects/${pid}/members`, { username: "tito", role: "owner" }],
    ["DELETE", `/api/projects/${pid}/members/${tito.id}`],
    ["POST", `/api/trash/tasks/${three}/restore`, {}],
    ["DELETE", `/api/trash/tasks/${three}`],
  ] as const)
    assert.equal((await call(method, path, body)).status, 404, `proyecto oculto: ${method} ${path}`);
  assert.deepEqual((await get("/api/trash")).tasks, [], "sus tareas van con el proyecto");
  assert.deepEqual((await asTito("GET", "/api/trash")).json.projects, [], "un editor no lo ve");
  assert.equal((await asTito("POST", `/api/trash/projects/${pid}/restore`, {})).status, 403);
  assert.equal((await asTito("DELETE", `/api/trash/projects/${pid}`)).status, 403);
  assert.equal((await call("POST", `/api/trash/projects/${pid}/restore`, {})).status, 200);
  assert.equal((await get(`/api/projects/${pid}/members`)).length, 2, "vuelven los miembros");
  assert.equal((await get(`/api/tasks/${one}/thread`)).length, thread.length);
  assert.deepEqual((await get("/api/trash")).tasks.map((t: any) => t.id), [three], "lo que ya estaba sigue en la papelera");

  // Borrado definitivo
  assert.equal((await call("DELETE", `/api/trash/tasks/${three}`)).status, 200);
  assert.equal((await call("POST", `/api/trash/tasks/${three}/restore`, {})).status, 404);
  assert.deepEqual((await get(`/api/projects/${pid}/tasks`))[0].deps, []);
  await call("DELETE", `/api/projects/${pid}`);
  assert.equal((await call("DELETE", `/api/trash/projects/${pid}`)).status, 200);
  const left = await get("/api/trash"); // «Prueba», borrado más arriba, sigue allí
  assert.deepEqual([left.projects.map((p: any) => p.name), left.tasks], [["Prueba"], []]);
  await call("DELETE", `/api/users/${tito.id}`);
}

// ---------- Resumen ----------
{
  const overview = async (who = call) => (await who("GET", "/api/overview")).json;
  const base = await overview();
  const pid = (await call("POST", "/api/projects", { name: "Resumen" })).json.id;
  const make = async (title: string) => (await call("POST", `/api/projects/${pid}/tasks`, { title })).json.id as number;
  const [one, two] = [await make("uno"), await make("dos")];
  await call("PATCH", `/api/tasks/${two}`, { status: "done" });
  const block = (await call("POST", `/api/tasks/${one}/thread`, { body: "trabado", tag: "blocker" })).json;
  await call("POST", `/api/tasks/${one}/thread`, { body: "seguir", tag: "next" });
  await call("POST", `/api/tasks/${two}/thread`, { body: "ya hecho", tag: "next" });
  const mine = (o: any) => o.projects.find((p: any) => p.id === pid);
  const bodies = (list: any[]) => list.filter((i) => i.project_id === pid).map((i) => i.body);

  let o = await overview();
  assert.deepEqual(mine(o).status, { todo: 1, doing: 0, review: 0, done: 1 });
  assert.deepEqual(mine(o).members.map((m: any) => m.name), ["Admin"]);
  assert.deepEqual([bodies(o.blockers), bodies(o.next)], [["trabado"], ["seguir"]]);
  assert.deepEqual([o.blockersTotal, o.nextTotal], [base.blockersTotal + 1, base.nextTotal + 1]);
  assert.equal(o.activity[0].body, "ya hecho");
  assert.equal(o.activity[0].task_title, "dos");
  const refs = async (who = call) => (await who("GET", "/api/overview/tasks")).json.filter((x: any) => x.project_id === pid).map((x: any) => x.title);
  assert.deepEqual(await refs(), ["dos", "uno"]);

  // Solo lo que el usuario puede ver
  const ana = { username: "ana", name: "Ana", password: "secreto123" };
  const { id: anaId } = (await call("POST", "/api/users", ana)).json;
  const asAna = client();
  await asAna("POST", "/api/auth/login", ana);
  assert.deepEqual((await asAna("GET", "/api/overview/tasks")).json, [], "no busca en proyectos ajenos");
  assert.deepEqual(await overview(asAna), { projects: [], blockers: [], blockersTotal: 0, next: [], nextTotal: 0, activity: [] });
  await call("PUT", `/api/projects/${pid}/members`, { username: "ana", role: "viewer" });
  o = await overview(asAna);
  assert.deepEqual(o.projects.map((p: any) => [p.id, p.role]), [[pid, "viewer"]]);
  assert.equal(o.blockersTotal, 1);
  assert.ok(o.activity.every((i: any) => i.project_id === pid));

  // Ni la papelera ni los bloqueos resueltos
  await call("PATCH", `/api/entries/${block.id}`, { resolved: true });
  assert.equal((await overview(asAna)).blockersTotal, 0);
  assert.deepEqual(await refs(asAna), ["dos", "uno"], "un lector también busca");
  await call("DELETE", `/api/tasks/${one}`);
  assert.deepEqual(await refs(asAna), ["dos"], "sin la papelera");
  o = await overview(asAna);
  assert.deepEqual([mine(o).status.todo, o.nextTotal, o.activity.some((i: any) => i.task_id === one)], [0, 0, false]);
  await call("DELETE", `/api/projects/${pid}`);
  assert.deepEqual(await refs(), [], "ni proyectos en la papelera");
  assert.deepEqual((await overview(asAna)).projects, []);
  assert.equal(mine(await overview()), undefined);
  await call("DELETE", `/api/trash/projects/${pid}`);
  await call("DELETE", `/api/users/${anaId}`);
  assert.equal((await client()("GET", "/api/overview")).status, 401);
}

// ---------- Responsable ----------
{
  const person = async (username: string, name: string) => (await call("POST", "/api/users", { username, name, password: "secreto123" })).json.id as number;
  const [luz, rai, rai2] = [await person("luz", "Luz Ñíguez"), await person("rai", "Rai"), await person("rai2", "Rai")];
  const pid = (await call("POST", "/api/projects", { name: "Responsables" })).json.id;
  const join_ = (username: string) => call("PUT", `/api/projects/${pid}/members`, { username, role: "editor" });
  const asLuz = client();
  await asLuz("POST", "/api/auth/login", { username: "luz", password: "secreto123" });
  const make = async (title: string, extra = {}) => (await call("POST", `/api/projects/${pid}/tasks`, { title, ...extra })).json;
  const task = await make("de Luz");
  const patch = (body: object) => call("PATCH", `/api/tasks/${task.id}`, body);

  assert.equal((await patch({ assignee_id: luz })).json.code, "invalidAssignee", "aún no es miembro");
  for (const bad of ["1", -1, 1.5]) assert.equal((await patch({ assignee_id: bad })).status, 400);
  assert.equal((await patch({ assignee: "Luz" })).json.code, "assigneeById", "el texto libre no se ignora en silencio");
  assert.equal((await call("POST", `/api/projects/${pid}/tasks`, { title: "x", assignee_id: luz })).status, 400);
  assert.equal((await asLuz("GET", `/api/projects/${pid}/assignees`)).status, 404);
  await join_("luz");
  assert.deepEqual((await asLuz("GET", `/api/projects/${pid}/assignees`)).json.map((u: any) => u.username), ["admin", "luz"], "miembros y administradores");

  let r = await patch({ assignee_id: luz });
  assert.deepEqual([r.json.assignee_id, r.json.assignee], [luz, "Luz Ñíguez"]);
  assert.equal((await call("GET", `/api/tasks/${task.id}/thread`)).json.at(-1).body, "Responsable: Sin asignar → Luz Ñíguez");
  assert.equal((await patch({ assignee_id: luz })).json.activity, r.json.activity, "repetirlo no escribe en el hilo");
  const mine = async () => (await asLuz("GET", "/api/tasks/mine")).json;
  assert.deepEqual((await mine()).map((x: any) => [x.id, x.project_name]), [[task.id, "Responsables"]]);
  assert.equal((await make("directa", { assignee_id: luz })).assignee, "Luz Ñíguez");

  // Fuera de «Mis tareas»: papelera y proyectos de los que ya no es miembro
  await call("DELETE", `/api/tasks/${task.id}`);
  assert.equal((await mine()).length, 1);
  await call("POST", `/api/trash/tasks/${task.id}/restore`, {});
  assert.equal((await mine()).length, 2, "al restaurar vuelve con su responsable");
  await call("DELETE", `/api/projects/${pid}`);
  assert.deepEqual(await mine(), []);
  await call("POST", `/api/trash/projects/${pid}/restore`, {});
  await call("DELETE", `/api/projects/${pid}/members/${luz}`);
  assert.deepEqual(await mine(), []);
  assert.equal((await patch({ title: "sigue editable", assignee_id: luz })).json.assignee_id, luz, "quitarlo del proyecto no rompe la tarea");

  // Usuario borrado: queda el nombre como texto, y se puede reasignar o quitar
  await call("DELETE", `/api/users/${luz}`);
  r = await patch({ priority: "alta" });
  assert.deepEqual([r.json.assignee_id, r.json.assignee], [null, "Luz Ñíguez"]);
  r = await patch({ assignee_id: null });
  assert.deepEqual([r.json.assignee_id, r.json.assignee], [null, ""], "quitar borra el texto heredado");

  // Migración desde texto libre: enlaza solo lo inequívoco entre quienes pueden asignarse
  const names = ["  LUZ ñíguez ", "RAI2", "Rai", "Nadie", "Admin"];
  const ids: number[] = [];
  for (const name of names) ids.push((await make(name)).id);
  await join_("rai");
  await join_("rai2");
  const back = (await call("POST", "/api/users", { username: "luz", name: "Luz Ñíguez", password: "secreto123" })).json.id;
  await join_("luz");
  const exec = (statement: string) =>
    store.sqlite ? store.sqlite.run(sql.raw(statement)) : store.tx((db) => (db as unknown as { execute(q: unknown): Promise<unknown> }).execute(sql.raw(statement)));
  await exec("ALTER TABLE tasks DROP COLUMN assignee_id");
  for (const [i, name] of names.entries()) await exec(`UPDATE tasks SET assignee = '${name}' WHERE id = ${ids[i]}`);
  await initSchema(store);
  await initSchema(store);
  const migrated = new Map((await call("GET", `/api/projects/${pid}/tasks`)).json.map((x: any) => [x.id, [x.assignee_id, x.assignee]]));
  assert.deepEqual(ids.map((id) => migrated.get(id)), [[back, "Luz Ñíguez"], [rai2, "Rai"], [null, "Rai"], [null, "Nadie"], [1, "Admin"]]);
  await call("DELETE", `/api/projects/${pid}`);
  await call("DELETE", `/api/trash/projects/${pid}`);
  for (const id of [rai, rai2, back]) await call("DELETE", `/api/users/${id}`);
}

// ---------- Webhook de GitHub ----------
{
  const make = async (project: number, title: string) => (await call("POST", `/api/projects/${project}/tasks`, { title })).json.id as number;
  const pid = (await call("POST", "/api/projects", { name: "Con GitHub" })).json.id;
  const other = (await call("POST", "/api/projects", { name: "Ajeno" })).json.id;
  const [one, two, foreign, binned] = [await make(pid, "uno"), await make(pid, "dos"), await make(other, "ajena"), await make(pid, "borrada")];
  await call("DELETE", `/api/tasks/${binned}`);

  // Configurarlo es cosa del propietario, y el secreto solo sale al generarlo
  const olga = { username: "olga", name: "Olga", password: "secreto123" };
  const { id: olgaId } = (await call("POST", "/api/users", olga)).json;
  const asOlga = client();
  await asOlga("POST", "/api/auth/login", olga);
  const settings = `/api/projects/${pid}/webhook`;
  assert.equal((await asOlga("POST", settings, {})).status, 404, "ajeno");
  await call("PUT", `/api/projects/${pid}/members`, { username: "olga", role: "editor" });
  for (const method of ["GET", "POST", "DELETE"]) assert.equal((await asOlga(method, settings, method === "GET" ? undefined : {})).status, 403, `editor: ${method}`);
  await call("DELETE", `/api/users/${olgaId}`);
  assert.equal((await call("GET", settings)).json.created_at, null);
  const created = await call("POST", settings, {});
  assert.equal(created.status, 201);
  let { secret } = created.json;
  assert.deepEqual(Object.keys((await call("GET", settings)).json), ["created_at"]);

  const sign = (body: string, key = secret) => `sha256=${createHmac("sha256", key).update(body).digest("hex")}`;
  const hook = async (body: string, { event = "push", signature = sign(body), project = pid } = {}) => {
    const res = await app.request(`/api/webhooks/github/${project}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-GitHub-Event": event, "X-Hub-Signature-256": signature },
      body,
    });
    return { status: res.status, json: (await res.json()) as any };
  };
  const commit = (sha: string, message: string, url = `https://github.com/o/r/commit/${sha.repeat(40)}`) => ({ id: sha.repeat(40), message, url, author: { username: "dev" } });
  const pushed = (...commits: object[]) => JSON.stringify({ repository: { full_name: "o/r" }, commits });
  const thread = async (id: number) => (await call("GET", `/api/tasks/${id}/thread`)).json as any[];

  const body = pushed(commit("a", `arregla HG-${one} y hg-${foreign}, HG-${binned}; #${two}, XHG-${two}\n\ndetalle`));
  for (const signature of ["", "sha256=00", sign(body, "otro"), sign(`${body} `), sign(body).replace("sha256", "sha1")])
    assert.equal((await hook(body, { signature })).status, 401, `firma: ${signature}`);
  assert.equal((await hook("{", { signature: "" })).status, 401, "no se parsea sin firma");
  assert.equal((await hook(body, { project: other })).status, 401, "el secreto es de un proyecto");
  assert.equal((await hook(body, { project: 999999 })).status, 401);
  assert.equal((await thread(one)).length, 1);
  assert.equal((await hook("x".repeat(1024 * 1024 + 1))).status, 413);
  assert.equal((await hook("{")).status, 400);
  assert.equal((await hook('{"commits":1}')).status, 400);
  assert.deepEqual((await hook("{}", { event: "ping" })).json, { ok: true, added: 0 });

  assert.deepEqual((await hook(body)).json, { ok: true, added: 1 }, "ni otra tarea de otro proyecto, ni la papelera, ni #n");
  assert.equal((await hook(body)).json.added, 0, "reentrega");
  const entry = (await thread(one)).at(-1);
  assert.deepEqual(
    [entry.kind, entry.author, entry.body],
    ["change", "dev (GitHub)", `Commit aaaaaaa en o/r: «arregla HG-${one} y hg-${foreign}, HG-${binned}; #${two}, XHG-${two}» https://github.com/o/r/commit/${"a".repeat(40)}`],
  );
  assert.equal((await thread(two)).length, 1);
  assert.equal((await thread(foreign)).length, 1);
  await call("POST", `/api/trash/tasks/${binned}/restore`, {});
  assert.equal((await thread(binned)).length, 1, "lo de la papelera no se escribió");

  // Texto y enlaces no fiables
  for (const [sha, url] of [["b", "javascript:alert(1)"], ["c", "http://github.com/o/r"], ["d", "https://github.com.evil.test/x"], ["e", "https://a@github.com/o/r"]]) {
    await hook(pushed(commit(sha, `HG-${two} \u202e<b>x</b>\u0000`, url)));
    assert.equal((await thread(two)).at(-1).body, `Commit ${sha.repeat(7)} en o/r: «HG-${two} <b>x</b>»`, url);
  }

  // Pull request: una entrada por estado
  const pr = (state: string, merged = false) =>
    JSON.stringify({
      action: "x",
      repository: { full_name: "o/r" },
      pull_request: { number: 7, title: "Cambio", body: `Cierra HG-${one}`, html_url: "https://github.com/o/r/pull/7", state, merged, user: { login: "Ana Admin" } },
    });
  const send = async (payload: string) => (await hook(payload, { event: "pull_request" })).json.added;
  assert.deepEqual([await send(pr("open")), await send(pr("open")), await send(pr("closed", true)), await send(pr("closed", true))], [1, 0, 1, 0]);
  const last = (await thread(one)).at(-1);
  assert.deepEqual([last.author, last.body], ["AnaAdmin (GitHub)", "PR #7 fusionado en o/r: «Cambio» https://github.com/o/r/pull/7"]);

  // Papelera del proyecto, rotación y revocación
  const later = pushed(commit("f", `HG-${one}`));
  await call("DELETE", `/api/projects/${pid}`);
  assert.equal((await hook(later)).status, 401, "proyecto en la papelera");
  await call("POST", `/api/trash/projects/${pid}/restore`, {});
  const old = sign(later);
  secret = (await call("POST", settings, {})).json.secret;
  assert.equal((await hook(later, { signature: old })).status, 401, "secreto rotado");
  assert.equal((await hook(later)).json.added, 1);
  assert.equal((await call("DELETE", settings)).status, 200);
  assert.equal((await hook(later)).status, 401, "revocado");

  // Purgar arrastra webhook y referencias
  await call("POST", settings, {});
  for (const id of [pid, other]) {
    await call("DELETE", `/api/projects/${id}`);
    assert.equal((await call("DELETE", `/api/trash/projects/${id}`)).status, 200);
  }
}

// ---------- Menciones y notificaciones ----------
{
  const person = async (username: string, name: string) => {
    const { id } = (await call("POST", "/api/users", { username, name, password: "secreto123" })).json;
    const as = client();
    await as("POST", "/api/auth/login", { username, password: "secreto123" });
    return { id: id as number, as };
  };
  const [ines, noa] = [await person("ines", "Inés"), await person("noa.b", "Noa")];
  const list = async (who = ines.as) => (await who("GET", "/api/notifications")).json as any[];
  const kinds = async (who = ines.as) => (await list(who)).map((n) => [n.kind, n.read_at !== null]);
  const pid = (await call("POST", "/api/projects", { name: "Avisos" })).json.id;
  const role = (username: string) => call("PUT", `/api/projects/${pid}/members`, { username, role: "editor" });
  const make = async (title: string, extra = {}) => (await call("POST", `/api/projects/${pid}/tasks`, { title, ...extra })).json.id as number;
  const task = await make("hablada");
  const note = (body: string, who = call) => who("POST", `/api/tasks/${task}/thread`, { body });

  await note("@ines aún no es miembro");
  assert.deepEqual(await list(), [], "quien no tiene acceso no recibe nada");
  await role("ines");
  await role("noa.b");
  await note("ines@ines.com y @inesita no cuentan");
  await note("yo mismo: @ines", ines.as);
  assert.deepEqual(await list(), [], "ni correos ni a uno mismo");
  await note("hola @INES y @noa.b. y otra vez @ines");
  const [first] = await list();
  assert.deepEqual(
    [first.kind, first.actor, first.task_id, first.task_title, first.project_name, first.excerpt, first.read_at],
    ["mention", "Admin", task, "hablada", "Avisos", "hola @INES y @noa.b. y otra vez @ines", null],
  );
  assert.equal((await list()).length, 1, "una por nota aunque se repita");
  assert.equal((await list(noa.as)).length, 1);

  // Asignaciones: a otro sí, a uno mismo no, y sin acumular al reasignar
  await call("PATCH", `/api/tasks/${task}`, { assignee_id: ines.id });
  await call("PATCH", `/api/tasks/${task}`, { assignee_id: null });
  await call("PATCH", `/api/tasks/${task}`, { assignee_id: ines.id });
  await ines.as("POST", `/api/projects/${pid}/tasks`, { title: "propia", assignee_id: ines.id });
  assert.deepEqual(await kinds(), [["assigned", false], ["mention", false]]);
  await make("nueva", { assignee_id: ines.id });
  assert.equal((await list()).length, 3);

  // Por MCP
  const { token } = (await call("POST", "/api/auth/tokens", { name: "avisos" })).json;
  const mcp = async (name: string, args: object) =>
    app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    });
  await mcp("add_note", { task_id: task, body: "@ines, desde el agente" });
  await mcp("create_task", { project_id: pid, title: "del agente", assignee_id: noa.id });
  assert.equal((await list())[0].actor, "Admin (agente)");
  assert.deepEqual((await list(noa.as))[0].kind, "assigned");

  // El webhook de GitHub no avisa a nadie
  const { secret } = (await call("POST", `/api/projects/${pid}/webhook`, {})).json;
  const payload = JSON.stringify({ repository: { full_name: "o/r" }, commits: [{ id: "a".repeat(40), message: `@ines HG-${task}`, url: "https://github.com/o/r/c", author: { username: "x" } }] });
  const count = (await list()).length;
  const hook = await app.request(`/api/webhooks/github/${pid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-GitHub-Event": "push", "X-Hub-Signature-256": `sha256=${createHmac("sha256", secret).update(payload).digest("hex")}` },
    body: payload,
  });
  assert.equal(((await hook.json()) as any).added, 1);
  assert.equal((await list()).length, count);

  // Cada uno marca solo las suyas
  const mine = (await list())[0].id;
  assert.equal((await noa.as("POST", `/api/notifications/${mine}/read`, {})).status, 404);
  assert.equal((await ines.as("POST", `/api/notifications/${mine}/read`, {})).status, 200);
  assert.deepEqual((await list()).map((n) => n.read_at !== null), [true, false, false, false]);
  await noa.as("POST", "/api/notifications/read", {});
  assert.ok((await list(noa.as)).every((n) => n.read_at));
  assert.equal((await list()).filter((n) => !n.read_at).length, 3, "las ajenas no se tocan");
  await ines.as("POST", "/api/notifications/read", {});
  assert.ok((await list()).every((n) => n.read_at));
  assert.equal((await client()("GET", "/api/notifications")).status, 401);

  // Se comprueba al leer: papelera y pérdida de acceso
  const all = await list();
  await call("DELETE", `/api/tasks/${task}`);
  assert.deepEqual((await list()).map((n) => n.task_title), ["nueva"]);
  await call("POST", `/api/trash/tasks/${task}/restore`, {});
  await call("DELETE", `/api/projects/${pid}`);
  assert.deepEqual(await list(), []);
  await call("POST", `/api/trash/projects/${pid}/restore`, {});
  assert.deepEqual(await list(), all);
  await call("DELETE", `/api/projects/${pid}/members/${ines.id}`);
  assert.deepEqual(await list(), []);
  await role("ines");

  // Acotado: se conservan las 100 más recientes
  for (let i = 0; i < 101; i++) await note(`@ines ${i}`);
  const capped = await list();
  assert.deepEqual([capped.length, capped[0].excerpt, capped.at(-1).excerpt], [100, "@ines 100", "@ines 1"]);

  // Purgar arrastra los avisos; borrar el usuario también
  await call("DELETE", `/api/tasks/${task}`);
  await call("DELETE", `/api/trash/tasks/${task}`);
  assert.ok((await list()).every((n) => n.task_id !== task));
  await call("DELETE", `/api/projects/${pid}`);
  await call("DELETE", `/api/trash/projects/${pid}`);
  for (const id of [ines.id, noa.id]) await call("DELETE", `/api/users/${id}`);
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
assert.ok(names.includes("my_tasks") && names.includes("list_assignees"));
assert.equal((await tool("update_task", { task_id: 1, assignee: "Eva" })).result.isError, true, "MCP tampoco ignora el texto libre");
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
