import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { streamSSE } from "hono/streaming";
import type { Store } from "../../db";
import { type AuthEnv, SESSION_COOKIE } from "../auth/middleware";
import { userBySession } from "../auth/repository";
import { subscribe } from "./bus";

// Por debajo del corte por inactividad de Bun (10 s).
const HEARTBEAT_MS = 5000;

export const eventRoutes = (store: Store) =>
  new Hono<AuthEnv>().get("/", (c) => {
    const token = getCookie(c, SESSION_COOKIE)!;
    return streamSSE(c, async (stream) => {
      let pending = false;
      const unsubscribe = subscribe(() => {
        pending = true;
      });
      stream.onAbort(unsubscribe);
      await stream.writeSSE({ event: "ready", data: "" });
      let idle = 0;
      // Agrupa ráfagas de cambios y corta si la sesión deja de valer.
      while (!stream.aborted && !stream.closed && (await store.tx((db) => userBySession(db, token)))) {
        await stream.sleep(500);
        idle += 500;
        if (!pending && idle < HEARTBEAT_MS) continue;
        await stream.writeSSE({ event: pending ? "change" : "ping", data: "" });
        pending = false;
        idle = 0;
      }
      unsubscribe();
    });
  });
