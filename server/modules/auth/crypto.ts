import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 32, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(password, salt)).toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, key] = stored.split(".").map((p) => Buffer.from(p, "base64url"));
  return timingSafeEqual(await derive(password, salt), key);
}

export const newToken = () => randomBytes(32).toString("base64url");
/** En la base solo se guarda el hash: una copia robada no sirve para entrar. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("base64url");
