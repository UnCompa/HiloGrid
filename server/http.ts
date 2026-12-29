// Validación de entrada y errores HTTP comunes a todos los módulos.
import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { type ErrorCode, type ErrorParams, errorBody } from "../shared/errors";

/** Error con código estable; app.ts lo convierte en `{ error, code, params }`. */
export function fail<C extends ErrorCode>(status: ContentfulStatusCode, code: C, ...params: ErrorParams<C>) {
  const body = errorBody(code, ...params);
  return new HTTPException(status, { message: body.error, cause: body });
}
export const badRequest = <C extends ErrorCode>(code: C, ...params: ErrorParams<C>) => fail(400, code, ...params);
export const notFound = (code: "notFound" | "projectNotFound" | "taskNotFound" | "blockerNotFound" | "tokenNotFound" | "userNotFound" | "noSuchUser" | "notMember" = "notFound") =>
  fail(404, code);
export const forbidden = (code: "forbidden" | "setupCode" | "alreadySetup" = "forbidden") => fail(403, code);

/**
 * Exige JSON en las escrituras. Un formulario de otra web solo puede enviar text/plain o similares;
 * `application/json` obliga al navegador a hacer un preflight CORS, que esta API no autoriza.
 */
export const requireJson = createMiddleware(async (c, next) => {
  const writes = ["POST", "PATCH", "PUT"].includes(c.req.method);
  if (writes && c.req.header("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw fail(415, "contentType");
  await next();
});

export const limitBody = bodyLimit({
  maxSize: 64 * 1024,
  onError: (c) => c.json(errorBody("tooLarge"), 413),
});

export type Body = Record<string, unknown>;

export async function readBody(c: Context): Promise<Body> {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw badRequest("invalidJson");
  return body as Body;
}

/** Mayor id posible: las columnas son INTEGER de 32 bits en Postgres. */
export const MAX_ID = 2_147_483_647;

export function idParam(c: Context, name = "id") {
  const id = Number(c.req.param(name));
  if (!Number.isSafeInteger(id) || id <= 0 || id > MAX_ID) throw notFound();
  return id;
}

/** Texto opcional, recortado. Devuelve undefined si el campo no viene. */
export function text(body: Body, key: string, max: number) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw badRequest("expectedText", { field: key });
  if (value.length > max) throw badRequest("tooLong", { field: key, max });
  if (value.includes("\0")) throw badRequest("badChar", { field: key }); // Postgres no los admite
  return value.trim();
}

type Simple = { [C in ErrorCode]: ErrorParams<C> extends [] ? C : never }[ErrorCode];

export function required(body: Body, key: string, max: number, code: Simple) {
  const value = text(body, key, max);
  if (!value) throw badRequest(code);
  return value;
}

export function oneOf<T extends string>(body: Body, key: string, options: readonly T[], code: Simple) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (!options.includes(value as T)) throw badRequest(code);
  return value as T;
}
