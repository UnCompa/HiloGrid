// Prueba de humo de la API. Se ejecuta igual en ambos runtimes:
//   bun server/smoke.ts     |     tsx server/smoke.ts
import assert from "node:assert/strict";
import { createApp } from "./app";
import { openDb } from "./db";
import { initSchema } from "./schema";

const db = await openDb(":memory:");
initSchema(db);
const app = createApp(db);
const runtime = typeof (globalThis as any).Bun !== "undefined" ? "Bun" : "Node";

const call = async (method: string, path: string, body?: unknown) => {
  const res = await app.request(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as any };
};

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

console.log(`✓ API OK en ${runtime}`);
