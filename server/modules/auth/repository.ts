import { and, eq, gt, lt, ne } from "drizzle-orm";
import type { User } from "../../../shared/domain";
import type { Db } from "../../db";
import { apiTokens, sessions, users } from "../../db/schema";
import { hashToken, newToken } from "./crypto";

export const SESSION_SECONDS = 30 * 24 * 3600;
const publicColumns = { id: users.id, username: users.username, name: users.name, is_admin: users.is_admin };

export const hasUsers = (db: Db) => !!db.select({ id: users.id }).from(users).limit(1).get();
export const listUsers = (db: Db): User[] => db.select(publicColumns).from(users).orderBy(users.id).all();
export const findByUsername = (db: Db, username: string) =>
  // La columna es NOCASE, así que la comparación ignora mayúsculas.
  db.select().from(users).where(eq(users.username, username)).get();
export const passwordHash = (db: Db, id: number) => db.select({ h: users.password_hash }).from(users).where(eq(users.id, id)).get()?.h;

export const insertUser = (db: Db, values: typeof users.$inferInsert): User =>
  db.insert(users).values(values).returning(publicColumns).get();
export const deleteUser = (db: Db, id: number) => db.delete(users).where(eq(users.id, id)).returning().all().length > 0;

/** Cambia la contraseña y cierra las demás sesiones del usuario. */
export function setPassword(db: Db, id: number, password_hash: string, keepSession = "") {
  const found = db.update(users).set({ password_hash }).where(eq(users.id, id)).returning().all().length > 0;
  db.delete(sessions).where(and(eq(sessions.user_id, id), ne(sessions.token_hash, hashToken(keepSession)))).run();
  return found;
}

export function createSession(db: Db, user_id: number) {
  const token = newToken();
  db.delete(sessions).where(lt(sessions.expires_at, new Date().toISOString())).run();
  const expires_at = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString();
  db.insert(sessions).values({ token_hash: hashToken(token), user_id, expires_at }).run();
  return token;
}
export const deleteSession = (db: Db, token: string) => void db.delete(sessions).where(eq(sessions.token_hash, hashToken(token))).run();

export const userBySession = (db: Db, token: string): User | undefined =>
  db
    .select(publicColumns)
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.user_id))
    .where(and(eq(sessions.token_hash, hashToken(token)), gt(sessions.expires_at, new Date().toISOString())))
    .get();

export const userByApiToken = (db: Db, token: string): User | undefined =>
  db.select(publicColumns).from(apiTokens).innerJoin(users, eq(users.id, apiTokens.user_id)).where(eq(apiTokens.token_hash, hashToken(token))).get();

const tokenColumns = { id: apiTokens.id, name: apiTokens.name, created_at: apiTokens.created_at };
export const listTokens = (db: Db, userId: number) => db.select(tokenColumns).from(apiTokens).where(eq(apiTokens.user_id, userId)).all();

export function createApiToken(db: Db, user_id: number, name: string) {
  const token = `hg_${newToken()}`;
  const row = db.insert(apiTokens).values({ user_id, name, token_hash: hashToken(token) }).returning(tokenColumns).get();
  return { ...row, token }; // el valor en claro solo se ve aquí
}
export const deleteToken = (db: Db, userId: number, id: number) =>
  db.delete(apiTokens).where(and(eq(apiTokens.id, id), eq(apiTokens.user_id, userId))).returning().all().length > 0;
