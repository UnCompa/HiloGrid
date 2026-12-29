import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import type { User } from "../../../shared/domain";
import type { Db } from "../../db";
import { apiTokens, sessions, users } from "../../db/schema";
import { hashToken, newToken } from "./crypto";

export const SESSION_SECONDS = 30 * 24 * 3600;
const publicColumns = { id: users.id, username: users.username, name: users.name, is_admin: users.is_admin };

export const hasUsers = async (db: Db) => (await db.select({ id: users.id }).from(users).limit(1)).length > 0;
export const listUsers = async (db: Db): Promise<User[]> => db.select(publicColumns).from(users).orderBy(users.id);
export const findByUsername = async (db: Db, username: string) =>
  // El usuario no distingue mayúsculas, en los dos motores.
  (await db.select().from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`))[0];
export const passwordHash = async (db: Db, id: number) => (await db.select({ h: users.password_hash }).from(users).where(eq(users.id, id)))[0]?.h;
export const isAdmin = async (db: Db, id: number) => (await db.select({ a: users.is_admin }).from(users).where(eq(users.id, id)))[0]?.a === true;

export const insertUser = async (db: Db, values: typeof users.$inferInsert): Promise<User> =>
  (await db.insert(users).values(values).returning(publicColumns))[0];
export const deleteUser = async (db: Db, id: number) => (await db.delete(users).where(eq(users.id, id)).returning()).length > 0;

/** Cambia la contraseña, cierra las demás sesiones del usuario y revoca sus tokens. */
export async function setPassword(db: Db, id: number, password_hash: string, keepSession = "") {
  const found = (await db.update(users).set({ password_hash }).where(eq(users.id, id)).returning()).length > 0;
  await db.delete(sessions).where(and(eq(sessions.user_id, id), ne(sessions.token_hash, hashToken(keepSession))));
  await db.delete(apiTokens).where(eq(apiTokens.user_id, id));
  return found;
}

export async function createSession(db: Db, user_id: number) {
  const token = newToken();
  await db.delete(sessions).where(lt(sessions.expires_at, new Date().toISOString()));
  const expires_at = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString();
  await db.insert(sessions).values({ token_hash: hashToken(token), user_id, expires_at });
  return token;
}
export const deleteSession = async (db: Db, token: string) => void (await db.delete(sessions).where(eq(sessions.token_hash, hashToken(token))));

export const userBySession = async (db: Db, token: string): Promise<User | undefined> =>
  (
    await db
      .select(publicColumns)
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.user_id))
      .where(and(eq(sessions.token_hash, hashToken(token)), gt(sessions.expires_at, new Date().toISOString())))
  )[0];

export const userByApiToken = async (db: Db, token: string): Promise<User | undefined> =>
  (
    await db
      .select(publicColumns)
      .from(apiTokens)
      .innerJoin(users, eq(users.id, apiTokens.user_id))
      .where(and(eq(apiTokens.token_hash, hashToken(token)), gt(apiTokens.expires_at, new Date().toISOString())))
  )[0];

const tokenColumns = { id: apiTokens.id, name: apiTokens.name, created_at: apiTokens.created_at, expires_at: apiTokens.expires_at };
export const listTokens = async (db: Db, userId: number) => db.select(tokenColumns).from(apiTokens).where(eq(apiTokens.user_id, userId));

export async function createApiToken(db: Db, user_id: number, name: string, days: number) {
  const token = `hg_${newToken()}`;
  const expires_at = new Date(Date.now() + days * 86_400_000).toISOString();
  const [row] = await db.insert(apiTokens).values({ user_id, name, token_hash: hashToken(token), expires_at }).returning(tokenColumns);
  return { ...row, token }; // el valor en claro solo se ve aquí
}
export const deleteToken = async (db: Db, userId: number, id: number) =>
  (await db.delete(apiTokens).where(and(eq(apiTokens.id, id), eq(apiTokens.user_id, userId))).returning()).length > 0;
