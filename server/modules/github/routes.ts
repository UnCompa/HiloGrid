import { createHmac, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { errorBody } from "../../../shared/errors";
import { requireProject } from "../../access";
import type { Store } from "../../db";
import { badRequest, fail, idParam } from "../../http";
import { newToken } from "../auth/crypto";
import type { AuthEnv } from "../auth/middleware";
import { publish } from "../events/bus";
import { logChange } from "../thread/repository";
import { mentions } from "./payload";
import { activeSecret, claimRef, deleteWebhook, saveSecret, webhookOf, writableTasks } from "./repository";

/** GitHub admite hasta 25 MB; un push o un PR normal ocupa muchísimo menos. */
const MAX_PAYLOAD = 1024 * 1024;

function signedBy(secret: string, body: Uint8Array, header: string) {
  const given = header.match(/^sha256=([0-9a-f]{64})$/)?.[1];
  return !!given && timingSafeEqual(createHmac("sha256", secret).update(body).digest(), Buffer.from(given, "hex"));
}

/** Entrada de GitHub: sin sesión, la firma del cuerpo es la única credencial. */
export const githubHookRoutes = (store: Store) =>
  new Hono().post("/github/:id", bodyLimit({ maxSize: MAX_PAYLOAD, onError: (c) => c.json(errorBody("tooLarge"), 413) }), async (c) => {
    const projectId = idParam(c);
    const raw = new Uint8Array(await c.req.arrayBuffer());
    const added = await store.tx(async (db) => {
      // El mismo 401 sin webhook, con el proyecto en la papelera o con mala firma: no revela cuál.
      const secret = await activeSecret(db, projectId);
      if (!secret || !signedBy(secret, raw, c.req.header("x-hub-signature-256") ?? "")) throw fail(401, "badSignature");
      let payload: unknown;
      try {
        payload = JSON.parse(new TextDecoder().decode(raw));
      } catch {
        throw badRequest("invalidJson");
      }
      const found = mentions(c.req.header("x-github-event") ?? "", payload);
      if (!found) throw badRequest("invalidJson");
      const ids = [...new Set(found.flatMap((m) => m.taskIds))];
      if (!ids.length) return 0;
      const writable = await writableTasks(db, projectId, ids);
      let count = 0;
      for (const m of found)
        for (const id of m.taskIds)
          if (writable.has(id) && (await claimRef(db, id, m.ref))) {
            await logChange(db, id, m.body, m.author);
            count++;
          }
      return count;
    });
    if (added) publish();
    return c.json({ ok: true, added });
  });

/** Configuración del webhook de un proyecto (con sesión, solo propietarios). */
export const webhookSettingsRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/:id/webhook", async (c) => {
      const id = idParam(c);
      const hook = await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        return webhookOf(db, id);
      });
      return c.json({ created_at: hook?.created_at ?? null });
    })
    // Crea o rota. Es la única vez que el secreto sale del servidor.
    .post("/:id/webhook", async (c) => {
      const id = idParam(c);
      const secret = newToken();
      await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        await saveSecret(db, id, secret);
      });
      return c.json({ secret }, 201);
    })
    .delete("/:id/webhook", async (c) => {
      const id = idParam(c);
      await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        await deleteWebhook(db, id);
      });
      return c.json({ ok: true });
    });
