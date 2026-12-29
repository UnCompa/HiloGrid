// Validación de entrada y errores HTTP comunes a todos los módulos.
import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";

export const badRequest = (message: string) => new HTTPException(400, { message });
export const notFound = (message = "No encontrado") => new HTTPException(404, { message });

/**
 * Exige JSON en las escrituras. Un formulario de otra web solo puede enviar text/plain o similares;
 * `application/json` obliga al navegador a hacer un preflight CORS, que esta API no autoriza.
 */
export const requireJson = createMiddleware(async (c, next) => {
  const writes = ["POST", "PATCH", "PUT"].includes(c.req.method);
  if (writes && c.req.header("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    throw new HTTPException(415, { message: "Se esperaba Content-Type: application/json" });
  await next();
});

export const limitBody = bodyLimit({
  maxSize: 64 * 1024,
  onError: (c) => c.json({ error: "La petición es demasiado grande" }, 413),
});

export type Body = Record<string, unknown>;

export async function readBody(c: Context): Promise<Body> {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw badRequest("JSON inválido");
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
export function text(body: Body, key: string, max: number, label: string) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw badRequest(`${label}: se esperaba texto`);
  if (value.length > max) throw badRequest(`${label}: máximo ${max} caracteres`);
  if (value.includes("\0")) throw badRequest(`${label}: carácter no permitido`); // Postgres no los admite
  return value.trim();
}

export function required(body: Body, key: string, max: number, message: string) {
  const value = text(body, key, max, key);
  if (!value) throw badRequest(message);
  return value;
}

export function oneOf<T extends string>(body: Body, key: string, options: readonly T[], message: string) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (!options.includes(value as T)) throw badRequest(message);
  return value as T;
}
export const forbidden = (message = "No tienes permiso para esta acción") => new HTTPException(403, { message });
